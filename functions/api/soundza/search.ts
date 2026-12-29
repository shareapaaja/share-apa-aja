import { productionAssetJson, type ProductionAssetEnv } from "../../lib/production-assets";
type SoundzaEnv = ProductionAssetEnv & { SOUNDZA_API_KEY?: string };
const API = "https://api.soundza.com/v1";
const TYPES = new Set(["sound_effect", "music", "ambience"]);
function validStudioKey(request: Request, env: SoundzaEnv): boolean {
  const expected = env.STUDIO_UPLOAD_PASSWORD?.trim() || "";
  const supplied = request.headers.get("X-Studio-Upload-Key") || "";
  const a = new TextEncoder().encode(expected), b = new TextEncoder().encode(supplied);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a[i] || 0) ^ (b[i] || 0);
  return Boolean(expected && supplied && diff === 0);
}
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("Origin") || request.headers.get("Referer");
  if (!origin) return false;
  try { return new URL(origin).origin === new URL(request.url).origin; } catch { return false; }
}
export const onRequestGet: PagesFunction<SoundzaEnv> = async ({ request, env }) => {
  if (!sameOrigin(request)) return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  if (!env.STUDIO_UPLOAD_PASSWORD?.trim()) return productionAssetJson({ error: "Akses Studio belum dikonfigurasi." }, 503);
  if (!validStudioKey(request, env)) return productionAssetJson({ error: "Kunci akses Studio tidak valid." }, 401);
  const apiKey = env.SOUNDZA_API_KEY?.trim();
  if (!apiKey) return productionAssetJson({ error: "Integrasi Soundza belum dikonfigurasi. Tambahkan SOUNDZA_API_KEY pada Cloudflare Pages Preview." }, 503);
  const incoming = new URL(request.url);
  const q = (incoming.searchParams.get("q") || "").trim().slice(0, 200);
  const type = (incoming.searchParams.get("type") || "sound_effect").toLowerCase();
  const page = Math.max(1, Math.min(10, Number(incoming.searchParams.get("page") || 1)));
  if (q.length < 2) return productionAssetJson({ error: "Masukkan kata pencarian minimal 2 karakter." }, 400);
  if (!TYPES.has(type)) return productionAssetJson({ error: "Jenis pencarian Soundza tidak valid." }, 400);
  const query = new URLSearchParams({ q, type, page: String(page), per_page: "20" });
  try {
    const response = await fetch(`${API}/sounds/search?${query.toString()}`, {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(15000),
    });
    const payload = await response.json().catch(() => null) as any;
    if (!response.ok) {
      const message = payload?.error?.message || (response.status === 401 ? "API key Soundza tidak valid atau sudah dicabut." : "Soundza gagal memproses pencarian.");
      return productionAssetJson({ error: message, retryAfter: response.headers.get("Retry-After") || undefined }, response.status === 429 ? 429 : response.status >= 500 ? 502 : response.status);
    }
    const sounds = Array.isArray(payload?.sounds) ? payload.sounds : [];
    return productionAssetJson({
      searchId: typeof payload.search_id === "string" ? payload.search_id : "",
      page: payload.page || page,
      totalResults: Number(payload.total_results) || 0,
      notes: Array.isArray(payload.notes) ? payload.notes : [],
      relaxedFilters: Array.isArray(payload.relaxed_filters) ? payload.relaxed_filters : [],
      sounds: sounds.map((sound: any) => ({
        id: String(sound.id || ""), title: String(sound.title || "Untitled sound"),
        description: typeof sound.description === "string" ? sound.description : "",
        type: sound.type || null, durationSec: typeof sound.duration === "number" ? sound.duration : null,
        tags: Array.isArray(sound.tags) ? sound.tags.slice(0, 16) : [],
        mood: Array.isArray(sound.mood) ? sound.mood.slice(0, 8) : [],
        goodFor: Array.isArray(sound.good_for) ? sound.good_for.slice(0, 8) : [],
        previewUrl: Array.isArray(sound.preview_files) ? sound.preview_files.find((file: any) => file?.type === "mp3")?.link || sound.preview_files[0]?.link || null : null,
        soundUrl: typeof sound.url === "string" ? sound.url : null,
        licenseName: sound.license?.name || "Soundza Standard License",
        licenseUrl: sound.license?.url || "https://soundza.com/license",
        attribution: typeof sound.attribution === "string" ? sound.attribution : "",
        fileExtension: sound.file_extension || null,
      })).filter((sound: any) => sound.id),
    }, 200);
  } catch (error) {
    return productionAssetJson({ error: error instanceof Error && error.name === "TimeoutError" ? "Pencarian Soundza melewati batas waktu. Coba lagi." : "Server tidak dapat menghubungi Soundza." }, 502);
  }
};
