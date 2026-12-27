import type { CanvaEnv } from "./canva";

export type ProductionAssetType = "vo" | "image" | "sfx" | "bgm" | "visual_effect" | "audio_mix" | "master_timeline";
export type ProductionAssetEnv = CanvaEnv & {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
};

export const PRODUCTION_ASSET_BUCKET = "saa-production-assets";
const MAX_ASSET_BYTES = 25 * 1024 * 1024;

export type ProductionAssetInput = {
  productionId: string;
  assetType: ProductionAssetType;
  sourcePhase: number;
  sceneId?: string | number;
  shotId?: string;
  filename: string;
  mimeType: string;
  durationMs?: number;
  widthPx?: number;
  heightPx?: number;
  sourceProvider?: string;
  sourceAssetId?: string;
  metadata?: Record<string, unknown>;
};

function safeSegment(value: string, fallback: string): string {
  const safe = value.normalize("NFKD").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
  return safe || fallback;
}

function storageObjectUrl(base: string, path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${base}/storage/v1/object/${PRODUCTION_ASSET_BUCKET}/${encoded}`;
}

function signedObjectUrl(base: string, value: string): string {
  if (/^https:\/\//i.test(value)) return value;
  return base + (value.startsWith("/") ? value : `/${value}`);
}

function supabaseConfig(env: ProductionAssetEnv): { base: string; key: string } {
  const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) throw new Error("Penyimpanan aset belum dikonfigurasi. Tambahkan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY pada Cloudflare Pages Preview.");
  return { base, key };
}

export async function storeProductionAsset(
  env: ProductionAssetEnv,
  input: ProductionAssetInput,
  bytes: Uint8Array
): Promise<{ id: string; storagePath: string; signedUrl: string; expiresIn: number; checksumSha256: string }> {
  if (!bytes.byteLength || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new Error("Ukuran aset kosong atau melebihi batas 25 MB per file pada Preview.");
  }
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(input.productionId)) throw new Error("Production ID tidak valid.");
  if (!Number.isInteger(input.sourcePhase) || input.sourcePhase < 3 || input.sourcePhase > 6) throw new Error("Fase sumber aset harus antara 3 dan 6.");
  const { base, key } = supabaseConfig(env);
  const filename = safeSegment(input.filename.replace(/\.[^.]+$/, ""), "asset") + (input.filename.match(/\.[A-Za-z0-9]{1,8}$/)?.[0].toLowerCase() || "");
  const scene = safeSegment(String(input.sceneId ?? "shared"), "shared");
  const shot = safeSegment(input.shotId || "none", "none");
  const path = [
    safeSegment(input.productionId, "production"),
    input.assetType,
    `scene-${scene}`,
    `shot-${shot}`,
    `${crypto.randomUUID()}-${filename}`
  ].join("/");
  const checksum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const checksumSha256 = [...checksum].map(value => value.toString(16).padStart(2, "0")).join("");

  const upload = await fetch(storageObjectUrl(base, path), {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": input.mimeType,
      "x-upsert": "false",
      "cache-control": "3600"
    },
    body: bytes
  });
  if (!upload.ok) {
    const detail = await upload.text().catch(() => "");
    throw new Error(`Supabase Storage menolak unggahan (HTTP ${upload.status}). ${detail.slice(0, 240)}`);
  }

  const row = {
    production_id: input.productionId,
    project_key: "share-apa-aja-studio",
    asset_type: input.assetType,
    source_phase: input.sourcePhase,
    scene_id: input.sceneId == null ? null : String(input.sceneId),
    shot_id: input.shotId || null,
    original_filename: input.filename.slice(0, 255),
    storage_bucket: PRODUCTION_ASSET_BUCKET,
    storage_path: path,
    mime_type: input.mimeType,
    file_size_bytes: bytes.byteLength,
    duration_ms: input.durationMs ?? null,
    width_px: input.widthPx ?? null,
    height_px: input.heightPx ?? null,
    checksum_sha256: checksumSha256,
    source_provider: input.sourceProvider?.slice(0, 80) || null,
    source_asset_id: input.sourceAssetId?.slice(0, 255) || null,
    status: "stored",
    metadata: input.metadata || {}
  };
  const insert = await fetch(`${base}/rest/v1/saa_production_assets`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify(row)
  });
  const inserted = await insert.json().catch(() => null) as Array<{ id?: string }> | null;
  if (!insert.ok || !inserted?.[0]?.id) {
    await fetch(storageObjectUrl(base, path), {
      method: "DELETE",
      headers: { apikey: key, Authorization: `Bearer ${key}` }
    }).catch(() => undefined);
    throw new Error(`File sudah diunggah tetapi metadata Supabase gagal disimpan (HTTP ${insert.status}).`);
  }
  const signed = await createProductionAssetSignedUrl(env, path, 3600);
  return { id: inserted[0].id, storagePath: path, signedUrl: signed, expiresIn: 3600, checksumSha256 };
}

export async function createProductionAssetSignedUrl(
  env: ProductionAssetEnv,
  storagePath: string,
  expiresIn = 3600
): Promise<string> {
  const { base, key } = supabaseConfig(env);
  const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${base}/storage/v1/object/sign/${PRODUCTION_ASSET_BUCKET}/${encoded}`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: Math.max(60, Math.min(86400, expiresIn)) })
  });
  const payload = await response.json().catch(() => null) as { signedURL?: string; signedUrl?: string; message?: string } | null;
  const value = payload?.signedURL || payload?.signedUrl;
  if (!response.ok || !value) throw new Error(`Supabase gagal membuat signed URL (HTTP ${response.status}).`);
  return signedObjectUrl(base, value);
}

export function productionAssetJson(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export function isAllowedAssetType(value: string): value is ProductionAssetType {
  return ["vo", "image", "sfx", "bgm", "visual_effect", "audio_mix", "master_timeline"].includes(value);
}

export const MAX_PRODUCTION_ASSET_BYTES = MAX_ASSET_BYTES;
