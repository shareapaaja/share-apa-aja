import {
  productionAssetJson,
  type ProductionAssetEnv,
} from "../../lib/production-assets";

const BUCKET = "saa-asset-library";
const MAX_FILE_BYTES = 25 * 1024 * 1024;

function validStudioKey(request: Request, env: ProductionAssetEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected);
  const b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return Boolean(expected && supplied && diff === 0);
}

function safeSlug(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 100);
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
    return productionAssetJson({ error: "Akses pustaka Studio tidak valid." }, 401);
  }

  let uploadedPath = "";
  try {
    const form = await request.formData();
    const file = form.get("file");
    const category = String(form.get("category") || "");
    const title = String(form.get("title") || "").trim().slice(0, 160);
    const slug = safeSlug(String(form.get("slug") || title));
    const license = String(form.get("license") || "").trim().slice(0, 500);
    const aiGenerated = String(form.get("aiGenerated") || "false") === "true";
    const tags = String(form.get("tags") || "").split(",").map(value => value.trim().toLowerCase()).filter(Boolean).slice(0, 20);
    const durationValue = Number(form.get("durationMs") || 0);
    const gainValue = Number(form.get("defaultGain") || (category === "bgm" ? 0.25 : category === "sfx" ? 0.85 : 1));
    if (!Number.isFinite(durationValue) || durationValue < 0 || !Number.isFinite(gainValue) || gainValue < 0 || gainValue > 1) {
      return productionAssetJson({ error: "Durasi atau gain bawaan tidak valid." }, 400);
    }
    const durationMs = Math.round(durationValue);
    const defaultGain = gainValue;
    if (!(file instanceof File) || !file.size || file.size > MAX_FILE_BYTES) {
      return productionAssetJson({ error: "Pilih file yang valid dengan ukuran maksimal 25 MB." }, 413);
    }
    if (!["sfx", "bgm", "vfx"].includes(category) || !title || !slug || !license) {
      return productionAssetJson({ error: "Kategori, judul, slug, dan catatan lisensi/sumber wajib diisi." }, 400);
    }
    const audioMime = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/x-wav", "audio/mp4", "audio/aac", "audio/ogg"];
    const visualMime = ["image/png", "image/jpeg", "image/webp", "video/mp4", "video/webm", "video/quicktime"];
    if ((category === "sfx" || category === "bgm") ? !audioMime.includes(file.type) : !visualMime.includes(file.type)) {
      return productionAssetJson({ error: category === "vfx" ? "VFX harus berupa PNG/JPEG/WebP atau MP4/WEBM/MOV." : "SFX/BGM harus berupa MP3/WAV/M4A/AAC/OGG." }, 415);
    }

    const base = env.SUPABASE_URL?.trim().replace(/\/$/, "");
    const key = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!base || !key) throw new Error("SUPABASE_URL atau SUPABASE_SECRET_KEY belum dikonfigurasi.");
    const extension = file.name.match(/\.[A-Za-z0-9]{1,8}$/)?.[0].toLowerCase() || "";
    const filename = `${crypto.randomUUID()}${extension}`;
    uploadedPath = `${category}/${slug}/${filename}`;
    const encodedPath = uploadedPath.split("/").map(encodeURIComponent).join("/");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const upload = await fetch(`${base}/storage/v1/object/${BUCKET}/${encodedPath}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": file.type, "x-upsert": "false", "cache-control": "3600" },
      body: bytes,
    });
    if (!upload.ok) {
      const detail = await upload.text().catch(() => "");
      throw new Error(`Supabase Storage menolak file pustaka (HTTP ${upload.status}). ${detail.slice(0, 180)}`);
    }

    const row = {
      category,
      slug,
      title,
      tags,
      storage_bucket: BUCKET,
      storage_path: uploadedPath,
      mime_type: file.type,
      duration_ms: durationMs,
      file_size_bytes: file.size,
      default_gain: defaultGain,
      is_active: true,
      metadata: { license, aiGenerated, uploadedFilename: file.name.slice(0, 255), checksumSha256: [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(value => value.toString(16).padStart(2, "0")).join("") },
    };
    const insert = await fetch(`${base}/rest/v1/saa_asset_library`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify(row),
    });
    const inserted = await insert.json().catch(() => null) as Array<{ id?: string }> | null;
    if (!insert.ok || !inserted?.[0]?.id) {
      await fetch(`${base}/storage/v1/object/${BUCKET}/${encodedPath}`, { method: "DELETE", headers: { apikey: key } }).catch(() => undefined);
      uploadedPath = "";
      const detail = insert.status === 409 ? "Slug sudah digunakan." : "Metadata katalog gagal disimpan.";
      throw new Error(`${detail} (HTTP ${insert.status}).`);
    }
    return productionAssetJson({ stored: true, assetId: inserted[0].id, slug, fileSizeBytes: file.size }, 201);
  } catch (error) {
    return productionAssetJson({ error: error instanceof Error ? error.message : "File pustaka gagal disimpan." }, 502);
  }
};
