import { getCanvaSession, json, writeCanvaSession, type CanvaEnv } from "../../lib/canva";
import { checkCanvaCapability } from "../../lib/canva";
export const onRequestPost: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ error: "Hubungkan Canva terlebih dahulu." }, 401);
    const capability = await checkCanvaCapability(session.accessToken);
    if (!capability.canGenerate) return json({ error: "Akun Canva belum memiliki kapabilitas image_generation. Tidak ada kredit yang digunakan." }, 403);
    const body = await request.json() as { prompt?: string; aspectRatio?: string; assetName?: string };
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    if (!prompt || prompt.length > 10000) return json({ error: "Prompt kosong atau melebihi 10.000 karakter." }, 400);
    const ratios: Record<string, string> = { "9:16": "portrait_9_16", "16:9": "landscape_16_9", "1:1": "square" };
    const response = await fetch("https://api.canva.com/rest/v1/image-generations", {
      method: "POST",
      headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt, model: "craft_v1_2k", aspect_ratio: ratios[body.aspectRatio || "9:16"] || "portrait_9_16",
        idempotency_key: crypto.randomUUID(),
        asset_upload: { type: "upload", asset_name: String(body.assetName || "Share Apa Aja Visual").slice(0, 255) }
      })
    });
    const payload = await response.json() as any;
    const headers = new Headers();
    if (setCookie) headers.set("Set-Cookie", setCookie);
    if (!response.ok || !payload.job?.id) return json({ error: payload.message || payload.error?.message || "Canva gagal memulai image generation.", details: payload.error?.code }, response.status || 502, headers);
    return json({ jobId: payload.job.id, status: payload.job.status || "in_progress" }, 202, headers);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Permintaan Canva gagal." }, 502);
  }
};
