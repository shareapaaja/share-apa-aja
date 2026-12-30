import { productionAssetJson, type ProductionAssetEnv } from "../../lib/production-assets";
type SoundzaEnv = ProductionAssetEnv & { SOUNDZA_API_KEY?: string };
type SoundzaSound = {
  id: string; url?: string; title?: string; description?: string | null;
  type?: "music" | "sound_effect" | "ambience" | null; duration?: number | null;
  tags?: string[]; mood?: string[]; good_for?: string[]; file_type?: string; file_extension?: string;
  license?: { name?: string; url?: string }; attribution?: string; ai_content?: "ai" | "some_ai";
  creator?: { name?: string; url?: string | null } | null; delivered?: unknown; mix?: unknown; optional_license_file?: unknown;
};
const API = "https://api.soundza.com/v1", BUCKET = "saa-asset-library", MAX_FILE_BYTES = 25 * 1024 * 1024;
function validStudioKey(request: Request, env: SoundzaEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "", supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected), b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return Boolean(expected && supplied && diff === 0);
}
function safeSlug(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 88);
}
async function readLimited(response: Response): Promise<Uint8Array> {
  if (Number(response.headers.get("Content-Length") || 0) > MAX_FILE_BYTES) throw new Error("File Soundza melebihi batas pustaka 25 MB.");
  if (!response.body) throw new Error("Soundza tidak mengirim file audio.");
  const reader = response.body.getReader(), chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_FILE_BYTES) { await reader.cancel().catch(() => undefined); throw new Error("File Soundza melebihi batas pustaka 25 MB."); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total); let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (!bytes.byteLength) throw new Error("File audio Soundza kosong.");
  return bytes;
}
function mimeFromExtension(ext: string): string {
  const map: Record<string,string> = { wav:"audio/wav", mp3:"audio/mpeg", ogg:"audio/ogg", m4a:"audio/mp4", aac:"audio/aac", flac:"audio/flac" };
  return map[ext] || "";
}
export const onRequestPost: PagesFunction<SoundzaEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (!origin || (() => { try { return new URL(origin).origin !== new URL(request.url).origin; } catch { return true; } })()) return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  if (!env.STUDIO_UPLOAD_PASSWORD?.trim()) return productionAssetJson({ error: "Akses Studio belum dikonfigurasi." }, 503);
  if (!validStudioKey(request, env)) return productionAssetJson({ error: "Kunci akses Studio tidak valid." }, 401);
  const apiKey = env.SOUNDZA_API_KEY?.trim();
  if (!apiKey) return productionAssetJson({ error: "Integrasi Soundza belum dikonfigurasi. Tambahkan SOUNDZA_API_KEY pada Cloudflare Pages Preview." }, 503);
  let storagePath = "", supabaseBase = "", supabaseKey = "";
  try {
    const body = await request.json() as { soundId?: string; searchId?: string; targetSlot?: string | null };
    const soundId = String(body.soundId || "").trim(), searchId = String(body.searchId || "").trim();
    const targetSlot = String(body.targetSlot || "").trim();
    if (targetSlot && !/^(bgm-0|sfx-\d{1,3}|vfx-\d{1,3})$/.test(targetSlot)) return productionAssetJson({ error:"Slot binding tidak valid." }, 400);
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(soundId) || !/^[A-Za-z0-9_-]{1,200}$/.test(searchId)) return productionAssetJson({ error: "Identitas suara atau sesi pencarian tidak valid." }, 400);
    supabaseBase = env.SUPABASE_URL?.trim().replace(/\/$/, "") || "";
    supabaseKey = env.SUPABASE_SECRET_KEY?.trim() || env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
    if (!supabaseBase || !supabaseKey) throw new Error("Penyimpanan Supabase belum dikonfigurasi.");
    const existingQuery = new URLSearchParams({ select:"id,category,title", "metadata->>soundzaSoundId":`eq.${soundId}`, limit:"2" });
    const existingResponse = await fetch(`${supabaseBase}/rest/v1/saa_asset_library?${existingQuery.toString()}`, { headers:{ apikey:supabaseKey, Accept:"application/json" } });
    if (!existingResponse.ok) throw new Error("Pemeriksaan aset Soundza yang sudah tersimpan gagal.");
    const existing = await existingResponse.json() as Array<{id:string;category:string;title:string;storage_bucket:string;storage_path:string;mime_type:string;duration_ms:number;file_size_bytes:number;default_gain:number;tags:string[];metadata:Record<string,unknown>}>;
    if (existing.length > 1) throw new Error("Metadata Soundza duplikat ditemukan. Impor dihentikan agar tidak membuat salinan tambahan.");
    if (existing.length === 1) {
      const asset = existing[0];
      const expectedCategory = targetSlot.startsWith("sfx-") ? "sfx" : targetSlot.startsWith("vfx-") ? "vfx" : targetSlot === "bgm-0" ? "bgm" : "";
      if (targetSlot && expectedCategory !== asset.category) return productionAssetJson({ error:"Kategori aset tidak cocok dengan slot tujuan." }, 422);
      return productionAssetJson({ stored:true, alreadyExists:true, assetId:asset.id, category:asset.category, title:asset.title, storagePath:asset.storage_path, storageBucket:asset.storage_bucket, soundzaId:soundId, targetSlot:targetSlot || null, durationMs:asset.duration_ms, fileSizeBytes:asset.file_size_bytes }, 200);
    }

    const soundResponse = await fetch(`${API}/sounds/${encodeURIComponent(soundId)}?for=${encodeURIComponent("tiktok video")}`, { headers:{ Authorization:`Bearer ${apiKey}`, Accept:"application/json" }, signal:AbortSignal.timeout(15000) });
    const sound = await soundResponse.json().catch(() => null) as SoundzaSound | {error?:{message?:string}} | null;
    if (!soundResponse.ok || !sound || !("id" in sound)) {
      const message = (sound as any)?.error?.message || "Detail suara tidak dapat diverifikasi di Soundza.";
      return productionAssetJson({ error:message }, soundResponse.status === 404 ? 404 : soundResponse.status === 401 ? 401 : 502);
    }
    const expectedCategory = targetSlot.startsWith("sfx-") ? "sfx" : targetSlot.startsWith("vfx-") ? "vfx" : targetSlot === "bgm-0" ? "bgm" : "";
    const category = sound.type === "sound_effect" ? "sfx" : sound.type === "music" ? "bgm" : sound.type === "ambience" ? (expectedCategory === "sfx" ? "sfx" : "bgm") : "";
    if (targetSlot && expectedCategory !== category) return productionAssetJson({ error:"Kategori suara Soundza tidak cocok dengan slot tujuan." }, 422);
    if (!category) return productionAssetJson({ error:"Jenis suara belum terklasifikasi Soundza, sehingga belum aman dimasukkan ke timeline." }, 422);
    const licenseName = sound.license?.name || "", licenseUrl = sound.license?.url || "";
    if (!licenseName || !/^https:\/\//i.test(licenseUrl)) throw new Error("Informasi lisensi Soundza tidak lengkap. Impor dihentikan.");
    const extension = String(sound.file_extension || "").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8);
    const declaredMime = String(sound.file_type || "").split(";")[0].trim().toLowerCase();
    const allowed = new Set(["audio/wav","audio/x-wav","audio/mpeg","audio/mp3","audio/ogg","audio/mp4","audio/aac","audio/flac"]);
    const mimeType = allowed.has(declaredMime) ? declaredMime : mimeFromExtension(extension);
    if (!mimeType || !allowed.has(mimeType)) throw new Error("Format audio Soundza tidak didukung oleh pustaka Studio.");
    const downloadQuery = new URLSearchParams({ search_id:searchId, for:"tiktok video" });
    const fileResponse = await fetch(`${API}/sounds/${encodeURIComponent(soundId)}/file?${downloadQuery.toString()}`, { headers:{ Authorization:`Bearer ${apiKey}` }, redirect:"follow", signal:AbortSignal.timeout(30000) });
    if (!fileResponse.ok) {
      const detail = await fileResponse.json().catch(() => null) as any;
      throw new Error(detail?.error?.message || `Soundza gagal mengunduh file (HTTP ${fileResponse.status}).`);
    }
    if (fileResponse.url && new URL(fileResponse.url).protocol !== "https:") throw new Error("Alamat file Soundza tidak aman.");
    const bytes = await readLimited(fileResponse);
    const fallbackExt = mimeType === "audio/mpeg" ? "mp3" : mimeType === "audio/ogg" ? "ogg" : "wav";
    const filename = `${safeSlug(sound.title || "soundza-audio") || "soundza-audio"}.${extension || fallbackExt}`;
    const slug = `soundza-${safeSlug(soundId)}`;
    storagePath = `${category}/${slug}/${crypto.randomUUID()}-${filename}`;
    const encodedPath = storagePath.split("/").map(encodeURIComponent).join("/");
    const upload = await fetch(`${supabaseBase}/storage/v1/object/${BUCKET}/${encodedPath}`, { method:"POST", headers:{ apikey:supabaseKey, "Content-Type":mimeType, "x-upsert":"false", "cache-control":"3600" }, body:bytes });
    if (!upload.ok) throw new Error(`Supabase Storage menolak file Soundza (HTTP ${upload.status}).`);
    const durationMs = Math.max(0, Math.round((Number(sound.duration) || 0) * 1000));
    const metadata = {
      license:`${licenseName} — ${licenseUrl}`, aiGenerated:sound.ai_content === "ai" || sound.ai_content === "some_ai",
      sourceProvider:"soundza", soundzaSoundId:sound.id, sourceUrl:sound.url || `https://soundza.com/sound/${sound.id}`,
      creator:sound.creator || null, attribution:sound.attribution || "", searchId,
      tags:Array.isArray(sound.tags) ? sound.tags.slice(0,30) : [], mood:Array.isArray(sound.mood) ? sound.mood.slice(0,20) : [],
      goodFor:Array.isArray(sound.good_for) ? sound.good_for.slice(0,20) : [], delivered:sound.delivered || null,
      recommendedMix:sound.mix || null, optionalLicenseFile:sound.optional_license_file || null, importedAt:new Date().toISOString(),
    };
    const row = {
      category, slug, title:String(sound.title || "Soundza audio").slice(0,160),
      tags:Array.isArray(sound.tags) ? sound.tags.slice(0,20) : [], storage_bucket:BUCKET, storage_path:storagePath,
      mime_type:mimeType, duration_ms:durationMs, file_size_bytes:bytes.byteLength,
      default_gain:category === "bgm" ? 0.2 : 0.85, is_active:true, metadata,
    };
    const insert = await fetch(`${supabaseBase}/rest/v1/saa_asset_library`, { method:"POST", headers:{ apikey:supabaseKey, "Content-Type":"application/json", Prefer:"return=representation" }, body:JSON.stringify(row) });
    const inserted = await insert.json().catch(() => null) as Array<{id?:string}> | null;
    if (!insert.ok || !inserted?.[0]?.id) {
      await fetch(`${supabaseBase}/storage/v1/object/${BUCKET}/${encodedPath}`, { method:"DELETE", headers:{apikey:supabaseKey} }).catch(() => undefined);
      storagePath = "";
      throw new Error(`Metadata pustaka gagal disimpan (HTTP ${insert.status}). File sementara sudah dibersihkan.`);
    }
    return productionAssetJson({ stored:true, alreadyExists:false, assetId:inserted[0].id, category, title:row.title, durationMs, fileSizeBytes:bytes.byteLength, storagePath, storageBucket:BUCKET, soundzaId:sound.id, targetSlot:targetSlot || null }, 201);
  } catch (error) {
    if (storagePath && supabaseBase && supabaseKey) {
      const encoded = storagePath.split("/").map(encodeURIComponent).join("/");
      await fetch(`${supabaseBase}/storage/v1/object/${BUCKET}/${encoded}`, { method:"DELETE", headers:{apikey:supabaseKey} }).catch(() => undefined);
    }
    return productionAssetJson({ error:error instanceof Error ? error.message : "Impor suara Soundza gagal." }, 502);
  }
};
