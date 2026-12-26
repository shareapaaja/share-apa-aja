import { getCanvaSession, json, type CanvaEnv } from "../../lib/canva";
import type { CanvaAppEnv } from "../../lib/canva-app-auth";

type RegisterEnv = CanvaEnv & CanvaAppEnv;
export const onRequestPost: PagesFunction<RegisterEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.CANVA_APP_IMAGES) return json({ error: "Penyimpanan gambar Canva App belum dikonfigurasi di Preview." }, 503);
  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ error: "Hubungkan Canva dari Share Apa Aja Studio sebelum menyinkronkan hasil render." }, 401);
    const body = await request.json() as Record<string, unknown>;
    const shotId = typeof body.shotId === "string" ? body.shotId.trim().slice(0, 80) : "";
    const sceneId = Number(body.sceneId);
    const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
    const assetId = typeof body.assetId === "string" ? body.assetId.trim() : "";
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    if (!shotId || !Number.isInteger(sceneId) || sceneId < 1 || !/^[A-Za-z0-9_-]{6,200}$/.test(jobId) || !assetId || !/^https:\/\//i.test(imageUrl)) {
      return json({ error: "Metadata gambar Fase 4 tidak lengkap atau tidak valid." }, 400);
    }
    const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
    });
    const identityPayload = await identityResponse.json() as { team_user?: { user_id?: string; team_id?: string }; message?: string };
    const ownerUserId = identityPayload.team_user?.user_id;
    const ownerBrandId = identityPayload.team_user?.team_id;
    if (!identityResponse.ok || !ownerUserId || !ownerBrandId) {
      return json({ error: identityPayload.message || "Identitas akun Canva tidak dapat diverifikasi untuk sinkronisasi gambar." }, 502);
    }
    const now = new Date();
    const record = {
      id: `${sceneId}-${shotId}-${jobId}`,
      sceneId,
      shotId,
      jobId,
      assetId,
      imageUrl,
      ownerUserId,
      ownerBrandId,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 23 * 60 * 60 * 1000).toISOString(),
    };
    await env.CANVA_APP_IMAGES.put(`rendered-image:${ownerBrandId}:${ownerUserId}:${sceneId}:${shotId}`, JSON.stringify(record), { expirationTtl: 24 * 60 * 60 });
    const headers = new Headers();
    if (setCookie) headers.set("Set-Cookie", setCookie);
    return json({ registered: true, image: record }, 200, headers);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Gambar tidak dapat disinkronkan." }, 502);
  }
};
