import {
  authenticateCanvaAppUser,
  canvaAppJson,
  canvaAppOptions,
  type CanvaAppEnv,
} from "../../lib/canva-app-auth";
import {
  createStorageAssetSignedUrl,
  type ProductionAssetEnv,
} from "../../lib/production-assets";

type AssetsEnv = CanvaAppEnv & ProductionAssetEnv;

type LibraryAssetLocation = { storage_bucket: string; storage_path: string };
type StoredAssetRow = {
  id: string;
  production_id: string;
  library_asset_id: string | null;
  scene_id: string | null;
  shot_id: string | null;
  cue_index: number | null;
  asset_type: string;
  original_filename: string;
  mime_type: string;
  duration_ms: number | null;
  storage_bucket: string;
  storage_path: string;
  status: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  library_asset?: LibraryAssetLocation | LibraryAssetLocation[] | null;
};

function supabaseCredentials(env: AssetsEnv): { base: string; key: string } {
  const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");
  return { base, key };
}

async function readOwnedAssets(
  env: AssetsEnv,
  owner: { userId: string; brandId: string },
  productionId?: string,
): Promise<StoredAssetRow[]> {
  const { base, key } = supabaseCredentials(env);
  const query = new URLSearchParams({
    select: "id,production_id,library_asset_id,scene_id,shot_id,cue_index,asset_type,original_filename,mime_type,duration_ms,storage_bucket,storage_path,status,metadata,created_at,library_asset:saa_asset_library(storage_bucket,storage_path)",
    "metadata->>ownerUserId": `eq.${owner.userId}`,
    "metadata->>ownerBrandId": `eq.${owner.brandId}`,
    status: "eq.stored",
    order: "created_at.desc",
    limit: "1000",
  });
  if (productionId) query.set("production_id", `eq.${productionId}`);

  const response = await fetch(`${base}/rest/v1/saa_production_assets?${query.toString()}`, {
    headers: { apikey: key, Accept: "application/json" },
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Daftar aset Supabase gagal dibaca (HTTP ${response.status}). ${detail.slice(0, 180)}`);
  }
  const rows = await response.json() as StoredAssetRow[];
  return Array.isArray(rows) ? rows : [];
}

function resolveAssetLocation(row: StoredAssetRow): { bucket: string; path: string } {
  const library = Array.isArray(row.library_asset) ? row.library_asset[0] : row.library_asset;
  if (row.library_asset_id && !library) {
    throw new Error(`Referensi aset pustaka untuk ${row.original_filename} tidak ditemukan.`);
  }
  const bucket = library?.storage_bucket || row.storage_bucket || "saa-production-assets";
  const path = library?.storage_path || row.storage_path;
  if (!path) throw new Error(`Storage path untuk ${row.original_filename} kosong.`);
  return { bucket, path };
}

export const onRequestOptions: PagesFunction<AssetsEnv> = ({ request, env }) =>
  canvaAppOptions(request, env);

export const onRequestGet: PagesFunction<AssetsEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) {
    return canvaAppJson({ code: "APP_ID_MISSING", error: "CANVA_APP_ID belum dikonfigurasi pada Preview." }, 503, request, env);
  }
  if (!env.CANVA_APP_IMAGES) {
    return canvaAppJson({ code: "KV_BINDING_MISSING", error: "Penyimpanan koneksi Canva Preview belum tersedia." }, 503, request, env);
  }

  const auth = await authenticateCanvaAppUser(request, env);
  if (!auth.ok) return canvaAppJson({ code: auth.code, error: auth.message }, 401, request, env);

  const connection = await env.CANVA_APP_IMAGES.get(`connection:${auth.user.brandId}:${auth.user.userId}`);
  if (!connection) {
    return canvaAppJson({ code: "CONNECTION_NOT_FOUND", error: "Hubungkan panel Canva ke Share Apa Aja Studio terlebih dahulu." }, 401, request, env);
  }

  const url = new URL(request.url);
  const productionId = url.searchParams.get("productionId")?.trim();
  if (productionId && !/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) {
    return canvaAppJson({ error: "Production ID tidak valid." }, 400, request, env);
  }

  try {
    const rows = await readOwnedAssets(env, auth.user, productionId || undefined);
    if (productionId && rows.length === 0) {
      return canvaAppJson({ code: "PRODUCTION_ACCESS_DENIED", error: "Produksi tidak ditemukan atau bukan milik akun Canva ini." }, 403, request, env);
    }

    if (!productionId) {
      const grouped = new Map<string, { productionId: string; assetCount: number; latestAssetAt: string }>();
      for (const row of rows) {
        const current = grouped.get(row.production_id);
        if (current) {
          current.assetCount += 1;
          if (Date.parse(row.created_at) > Date.parse(current.latestAssetAt)) current.latestAssetAt = row.created_at;
        } else {
          grouped.set(row.production_id, {
            productionId: row.production_id,
            assetCount: 1,
            latestAssetAt: row.created_at,
          });
        }
      }
      return canvaAppJson({
        productions: [...grouped.values()].sort((a, b) => Date.parse(b.latestAssetAt) - Date.parse(a.latestAssetAt)),
        ownershipFilter: "verified_canva_user_and_brand",
      }, 200, request, env);
    }

    const expiresInSeconds = 3600;
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    const assets = await Promise.all(rows.map(async row => {
      const location = resolveAssetLocation(row);
      const signedUrl = await createStorageAssetSignedUrl(env, location.bucket, location.path, expiresInSeconds);
      return {
        id: row.id,
        productionId: row.production_id,
        libraryAssetId: row.library_asset_id,
        sceneId: row.scene_id,
        shotId: row.shot_id,
        cueIndex: row.cue_index ?? 1,
        assetType: row.asset_type,
        originalFilename: row.original_filename,
        mimeType: row.mime_type,
        durationMs: row.duration_ms,
        metadata: row.metadata ?? {},
        status: row.status,
        signedUrl,
        expiresAt,
      };
    }));

    return canvaAppJson({
      productionId,
      expiresAt,
      assets,
      ownershipFilter: "verified_canva_user_and_brand",
      storageRouting: "production_or_referenced_library_bucket",
    }, 200, request, env);
  } catch (error) {
    console.error(JSON.stringify({
      event: "canva_production_assets_read_failed",
      reason: error instanceof Error ? error.name : "unknown",
    }));
    return canvaAppJson({
      code: "ASSET_LIST_FAILED",
      error: error instanceof Error ? error.message : "Aset produksi tidak dapat dibaca.",
    }, 502, request, env);
  }
};
