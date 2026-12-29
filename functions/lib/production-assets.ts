import type { CanvaEnv } from "./canva";

export type ProductionAssetType = "vo" | "image" | "sfx" | "bgm" | "vfx" | "derived_mix" | "visual_effect" | "audio_mix" | "master_timeline";
export type ProductionAssetEnv = CanvaEnv & {
  SUPABASE_URL?: string;
  STUDIO_UPLOAD_PASSWORD?: string;
  SUPABASE_SECRET_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string; // Legacy fallback during key migration.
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
  const path = value.startsWith("/") ? value : `/${value}`;
  // Supabase Storage's REST API returns /object/sign/... (without /storage/v1).
  // Browser-facing signed URLs must include the Storage API prefix.
  if (path.startsWith("/storage/v1/")) return base + path;
  return base + "/storage/v1" + path;
}

function supabaseConfig(env: ProductionAssetEnv): { base: string; key: string } {
  const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!base || !key) throw new Error("Penyimpanan aset belum dikonfigurasi. Tambahkan SUPABASE_URL dan SUPABASE_SECRET_KEY pada Cloudflare Pages Preview.");
  return { base, key };
}

export async function storeProductionAsset(
  env: ProductionAssetEnv,
  input: ProductionAssetInput,
  bytes: Uint8Array
): Promise<{ id: string; storagePath: string; checksumSha256: string; idempotentReplay?: boolean }> {
  if (!bytes.byteLength || bytes.byteLength > MAX_ASSET_BYTES) {
    throw new Error("Ukuran aset kosong atau melebihi batas 25 MB per file pada Preview.");
  }
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(input.productionId)) throw new Error("Production ID tidak valid.");
  if (!Number.isInteger(input.sourcePhase) || input.sourcePhase < 3 || input.sourcePhase > 6) throw new Error("Fase sumber aset harus antara 3 dan 6.");
  const { base, key } = supabaseConfig(env);
  const filename = safeSegment(input.filename.replace(/\.[^.]+$/, ""), "asset") + (input.filename.match(/\.[A-Za-z0-9]{1,8}$/)?.[0].toLowerCase() || "");
  const scene = safeSegment(String(input.sceneId ?? "shared"), "shared");
  const shot = safeSegment(input.shotId || "none", "none");
  const checksum = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const checksumSha256 = [...checksum].map(value => value.toString(16).padStart(2, "0")).join("");
  const idempotencyKey = input.sourceAssetId?.slice(0, 255) ||
    [input.assetType, input.sourcePhase, scene, shot, checksumSha256].join(":");
  const existingQuery = new URLSearchParams({
    select: "id,storage_bucket,storage_path,checksum_sha256,status",
    production_id: `eq.${input.productionId}`,
    source_asset_id: `eq.${idempotencyKey}`,
    limit: "2",
  });
  const existingResponse = await fetch(`${base}/rest/v1/saa_production_assets?${existingQuery.toString()}`, {
    headers: { apikey: key, Accept: "application/json" },
  });
  if (!existingResponse.ok) throw new Error(`Pemeriksaan idempotensi aset gagal (HTTP ${existingResponse.status}).`);
  let existingRows = await existingResponse.json() as Array<{
    id: string; storage_bucket: string; storage_path: string; checksum_sha256: string | null; status: string;
  }>;
  if (existingRows.length === 0) {
    const legacyQuery = new URLSearchParams({
      select: "id,storage_bucket,storage_path,checksum_sha256,status",
      production_id: `eq.${input.productionId}`,
      asset_type: `eq.${input.assetType}`,
      source_phase: `eq.${input.sourcePhase}`,
      scene_id: input.sceneId == null ? "is.null" : `eq.${String(input.sceneId)}`,
      shot_id: input.shotId ? `eq.${input.shotId}` : "is.null",
      checksum_sha256: `eq.${checksumSha256}`,
      source_asset_id: "is.null",
      limit: "2",
    });
    const legacyResponse = await fetch(`${base}/rest/v1/saa_production_assets?${legacyQuery.toString()}`, {
      headers: { apikey: key, Accept: "application/json" },
    });
    if (!legacyResponse.ok) throw new Error(`Pemeriksaan aset lama gagal (HTTP ${legacyResponse.status}).`);
    existingRows = await legacyResponse.json() as typeof existingRows;
  }
  if (existingRows.length > 1) throw new Error("Ditemukan metadata duplikat untuk kunci aset yang sama. Upload dihentikan.");
  if (existingRows.length === 1) {
    const existing = existingRows[0];
    if (existing.status !== "stored" || existing.storage_bucket !== PRODUCTION_ASSET_BUCKET ||
        existing.checksum_sha256 !== checksumSha256) {
      throw new Error("Kunci upload sudah digunakan oleh aset dengan status atau hash berbeda. Upload dihentikan (HTTP 409).");
    }
    const existingPath = existing.storage_path.split("/").map(encodeURIComponent).join("/");
    const verifyResponse = await fetch(`${base}/storage/v1/object/${PRODUCTION_ASSET_BUCKET}/${existingPath}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!verifyResponse.ok) throw new Error(`Metadata ditemukan tetapi file Storage tidak dapat diverifikasi (HTTP ${verifyResponse.status}).`);
    const existingBytes = new Uint8Array(await verifyResponse.arrayBuffer());
    const existingDigest = new Uint8Array(await crypto.subtle.digest("SHA-256", existingBytes));
    const existingHash = [...existingDigest].map(value => value.toString(16).padStart(2, "0")).join("");
    if (existingHash !== checksumSha256) throw new Error("Hash file tersimpan tidak cocok dengan file yang di-retry.");
    return { id: existing.id, storagePath: existing.storage_path, checksumSha256, idempotentReplay: true };
  }
  const path = [
    safeSegment(input.productionId, "production"),
    input.assetType,
    `scene-${scene}`,
    `shot-${shot}`,
    `${crypto.randomUUID()}-${filename}`
  ].join("/");

  const upload = await fetch(storageObjectUrl(base, path), {
    method: "POST",
    headers: {
      apikey: key,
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
    source_asset_id: idempotencyKey,
    status: "stored",
    metadata: input.metadata || {}
  };
  const insert = await fetch(`${base}/rest/v1/saa_production_assets`, {
    method: "POST",
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify(row)
  });
  const inserted = await insert.json().catch(() => null) as Array<{ id?: string }> | null;
  if (!insert.ok || !inserted?.[0]?.id) {
    await fetch(storageObjectUrl(base, path), {
      method: "DELETE",
      headers: { apikey: key }
    }).catch(() => undefined);
    throw new Error(`File sudah diunggah tetapi metadata Supabase gagal disimpan (HTTP ${insert.status}).`);
  }
  return { id: inserted[0].id, storagePath: path, checksumSha256 };
}

export async function createStorageAssetSignedUrl(
  env: ProductionAssetEnv,
  bucket: string,
  storagePath: string,
  expiresIn = 3600
): Promise<string> {
  const allowedBuckets = new Set([PRODUCTION_ASSET_BUCKET, "saa-asset-library"]);
  if (!allowedBuckets.has(bucket)) throw new Error("Bucket aset tidak diizinkan.");
  if (!storagePath || storagePath.startsWith("/") || storagePath.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("Storage path aset tidak valid.");
  }
  const { base, key } = supabaseConfig(env);
  const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
  const response = await fetch(`${base}/storage/v1/object/sign/${bucket}/${encoded}`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: Math.max(60, Math.min(86400, expiresIn)) })
  });
  const payload = await response.json().catch(() => null) as { signedURL?: string; signedUrl?: string; message?: string } | null;
  const value = payload?.signedURL || payload?.signedUrl;
  if (!response.ok || !value) throw new Error(`Supabase gagal membuat signed URL untuk bucket ${bucket} (HTTP ${response.status}).`);
  return signedObjectUrl(base, value);
}

export async function createProductionAssetSignedUrl(
  env: ProductionAssetEnv,
  storagePath: string,
  expiresIn = 3600
): Promise<string> {
  return createStorageAssetSignedUrl(env, PRODUCTION_ASSET_BUCKET, storagePath, expiresIn);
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
  return ["vo", "image", "sfx", "bgm", "vfx", "derived_mix", "visual_effect", "audio_mix", "master_timeline"].includes(value);
}

export const MAX_PRODUCTION_ASSET_BYTES = MAX_ASSET_BYTES;
