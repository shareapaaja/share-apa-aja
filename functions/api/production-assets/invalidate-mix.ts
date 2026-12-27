import {
  productionAssetJson,
  type ProductionAssetEnv,
} from "../../lib/production-assets";

function validStudioKey(request: Request, env: ProductionAssetEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return Boolean(expected && supplied && diff === 0);
}

export const onRequestPost: PagesFunction<ProductionAssetEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  }
  if (!env.STUDIO_UPLOAD_PASSWORD?.trim()) {
    return productionAssetJson({ error: "Akses penyimpanan Studio belum dikonfigurasi." }, 503);
  }
  if (!validStudioKey(request, env)) {
    return productionAssetJson({ error: "Akses penyimpanan Studio tidak valid." }, 401);
  }

  try {
    const body = await request.json() as { productionId?: string; reason?: string };
    const productionId = typeof body.productionId === "string" ? body.productionId.trim() : "";
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) {
      return productionAssetJson({ error: "Production ID tidak valid." }, 400);
    }
    const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");
    const query = new URLSearchParams({
      production_id: `eq.${productionId}`,
      asset_type: "in.(derived_mix,audio_mix)",
      status: "in.(stored,ready,transfer_pending,transferred,transfer_failed,archived)",
      select: "id",
    });
    const response = await fetch(`${base}/rest/v1/saa_production_assets?${query.toString()}`, {
      method: "PATCH",
      headers: {
        apikey: key,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({ status: "stale" }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Gagal menandai derived_mix lama sebagai stale (HTTP ${response.status}). ${detail.slice(0, 180)}`);
    }
    const changed = await response.json().catch(() => []) as Array<{ id: string }>;
    return productionAssetJson({
      success: true,
      productionId,
      staleCount: Array.isArray(changed) ? changed.length : 0,
      reason: typeof body.reason === "string" ? body.reason.slice(0, 160) : "source_or_mix_configuration_changed",
    });
  } catch (error) {
    return productionAssetJson({
      error: error instanceof Error ? error.message : "Invalidasi derived_mix gagal.",
    }, 502);
  }
};
