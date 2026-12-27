import {
  createStorageAssetSignedUrl,
  productionAssetJson,
  type ProductionAssetEnv,
} from "../lib/production-assets";

type LibraryRow = {
  id: string;
  category: "sfx" | "bgm" | "vfx";
  slug: string;
  title: string;
  tags: string[];
  storage_bucket: string;
  storage_path: string;
  mime_type: string;
  duration_ms: number;
  file_size_bytes: number;
  default_gain: number | null;
  metadata: Record<string, unknown> | null;
};

function validStudioKey(request: Request, env: ProductionAssetEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    diff |= (a[i] || 0) ^ (b[i] || 0);
  }
  return Boolean(expected && supplied && diff === 0);
}

export const onRequestGet: PagesFunction<ProductionAssetEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin") || request.headers.get("Referer");
  if (!origin || new URL(origin).host !== new URL(request.url).host) {
    return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  }
  if (!env.STUDIO_UPLOAD_PASSWORD?.trim()) {
    return productionAssetJson({ error: "Akses penyimpanan Studio belum dikonfigurasi." }, 503);
  }
  if (!validStudioKey(request, env)) {
    return productionAssetJson({ error: "Akses pustaka Studio tidak valid." }, 401);
  }

  try {
    const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");
    const query = new URLSearchParams({
      select: "id,category,slug,title,tags,storage_bucket,storage_path,mime_type,duration_ms,file_size_bytes,default_gain,metadata",
      is_active: "eq.true",
      order: "category.asc,title.asc",
      limit: "500",
    });
    const response = await fetch(`${base}/rest/v1/saa_asset_library?${query.toString()}`, {
      headers: { apikey: key, Accept: "application/json" },
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Katalog pustaka gagal dibaca (HTTP ${response.status}). ${detail.slice(0, 180)}`);
    }
    const rows = await response.json() as LibraryRow[];
    const expiresInSeconds = 3600;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    const assets = await Promise.all((Array.isArray(rows) ? rows : []).map(async row => ({
      id: row.id,
      category: row.category,
      slug: row.slug,
      title: row.title,
      tags: Array.isArray(row.tags) ? row.tags : [],
      mimeType: row.mime_type,
      durationMs: row.duration_ms,
      fileSizeBytes: row.file_size_bytes,
      defaultGain: row.default_gain ?? 1,
      metadata: row.metadata ?? {},
      signedUrl: await createStorageAssetSignedUrl(env, row.storage_bucket, row.storage_path, expiresInSeconds),
      expiresAt,
    })));
    return productionAssetJson({ assets, expiresAt, count: assets.length }, 200);
  } catch (error) {
    return productionAssetJson({
      error: error instanceof Error ? error.message : "Pustaka aset gagal dimuat.",
    }, 502);
  }
};
