import { getCanvaSession, json, type CanvaEnv } from "../../lib/canva";
import { authenticateCanvaAppUser, type CanvaAppEnv } from "../../lib/canva-app-auth";
import { storeProductionAsset, type ProductionAssetEnv } from "../../lib/production-assets";

type RegisterEnv = CanvaEnv & CanvaAppEnv & ProductionAssetEnv;

export const onRequestPost: PagesFunction<RegisterEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.CANVA_APP_IMAGES) return json({ error: "Penyimpanan metadata Canva App belum dikonfigurasi." }, 503);

  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ error: "Hubungkan Canva dari Share Apa Aja Studio sebelum menyinkronkan hasil render." }, 401);

    const body = await request.json() as Record<string, unknown>;
    const shotId = typeof body.shotId === "string" ? body.shotId.trim().slice(0, 80) : "";
    const sceneId = Number(body.sceneId);
    const jobId = typeof body.jobId === "string" ? body.jobId.trim() : "";
    const assetId = typeof body.assetId === "string" ? body.assetId.trim() : "";
    const imageUrl = typeof body.imageUrl === "string" ? body.imageUrl.trim() : "";
    const productionId = typeof body.productionId === "string" ? body.productionId.trim() : "";
    if (!shotId || !Number.isInteger(sceneId) || sceneId < 1 || !/^[A-Za-z0-9_-]{6,200}$/.test(jobId) || !assetId || !productionId || !/^https:\/\//i.test(imageUrl)) {
      return json({ error: "Metadata gambar Fase 4 tidak lengkap atau tidak valid." }, 400);
    }

    const source = new URL(imageUrl);
    const allowedHost = source.hostname === "canva.com" || source.hostname.endsWith(".canva.com") || source.hostname === "canvausercontent.com" || source.hostname.endsWith(".canvausercontent.com");
    if (source.protocol !== "https:" || !allowedHost) return json({ error: "Host gambar Canva tidak termasuk daftar sumber yang diizinkan." }, 400);

    const identityResponse = await fetch("https://api.canva.com/rest/v1/users/me", {
      headers: { Authorization: `Bearer ${session.accessToken}`, Accept: "application/json" },
    });
    const identityPayload = await identityResponse.json() as { team_user?: { user_id?: string; team_id?: string }; message?: string };
    const ownerUserId = identityPayload.team_user?.user_id;
    const ownerBrandId = identityPayload.team_user?.team_id;
    if (!identityResponse.ok || !ownerUserId || !ownerBrandId) {
      return json({ error: identityPayload.message || "Identitas akun Canva tidak dapat diverifikasi untuk sinkronisasi gambar." }, 502);
    }

    const imageResponse = await fetch(source.toString(), { headers: { Accept: "image/png,image/jpeg,image/webp" }, redirect: "manual" });
    if (!imageResponse.ok || imageResponse.status >= 300) return json({ error: `Canva image URL tidak dapat diambil (HTTP ${imageResponse.status}).` }, 502);
    const mimeType = (imageResponse.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!["image/png", "image/jpeg", "image/webp"].includes(mimeType)) return json({ error: "Canva mengembalikan format gambar yang tidak didukung." }, 415);
    const imageBytes = new Uint8Array(await imageResponse.arrayBuffer());
    if (!imageBytes.byteLength || imageBytes.byteLength > 25 * 1024 * 1024) return json({ error: "Gambar kosong atau melebihi batas 25 MB." }, 413);

    const stored = await storeProductionAsset(env, {
      productionId,
      assetType: "image",
      sourcePhase: 4,
      sceneId,
      shotId,
      filename: `VISUAL_${shotId}.${mimeType === "image/jpeg" ? "jpg" : mimeType.split("/")[1]}`,
      mimeType,
      sourceProvider: "canva_image_generation",
      sourceAssetId: assetId,
      metadata: { canvaJobId: jobId, ownerUserId, ownerBrandId }
    }, imageBytes);

    const now = new Date();
    const record = {
      id: `${sceneId}-${shotId}-${jobId}`,
      sceneId,
      shotId,
      jobId,
      assetId,
      storageAssetId: stored.id,
      storagePath: stored.storagePath,
      ownerUserId,
      ownerBrandId,
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    };
    await env.CANVA_APP_IMAGES.put(`rendered-image:${ownerBrandId}:${ownerUserId}:${sceneId}:${shotId}`, JSON.stringify(record), { expirationTtl: 30 * 24 * 60 * 60 });
    const response = json({ registered: true, storedInSupabase: true, assetId: stored.id, storagePath: stored.storagePath }, 200);
    if (setCookie) response.headers.set("Set-Cookie", setCookie);
    return response;
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Gambar tidak dapat disimpan ke Supabase." }, 502);
  }
};
