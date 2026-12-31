import { productionAssetJson, type ProductionAssetEnv } from "../../lib/production-assets";

type SoundzaEnv = ProductionAssetEnv & { SOUNDZA_API_KEY?: string };

const API = "https://api.soundza.com/v1";
const TYPES = new Set(["sound_effect", "music", "ambience"]);
const ALLOWED_MOODS = new Set([
  "airy", "heavy", "metallic", "bright", "dark", "punchy",
  "soft", "warm", "glitchy", "organic", "cinematic", "cartoony", "retro",
]);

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

function cleanFilter(value: string | null, maxLength = 80): string | null {
  if (!value) return null;
  const cleaned = value.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, "").replace(/\s+/g, " ").slice(0, maxLength);
  return cleaned || null;
}

function normalizeStringArray(value: unknown, limit = 8): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string")
    .map(item => item.trim()).filter(Boolean).slice(0, limit);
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
  const pageValue = Number(incoming.searchParams.get("page") || 1);
  const page = Number.isFinite(pageValue) ? Math.max(1, Math.min(10, Math.floor(pageValue))) : 1;
  const perPageValue = Number(incoming.searchParams.get("per_page") || 3);
  const perPage = Number.isFinite(perPageValue) ? Math.max(1, Math.min(3, Math.floor(perPageValue))) : 3;

  if (q.length < 2) return productionAssetJson({ error: "Masukkan kata pencarian minimal 2 karakter." }, 400);
  if (!TYPES.has(type)) return productionAssetJson({ error: "Jenis pencarian Soundza tidak valid." }, 400);

  const moodInput = incoming.searchParams.get("mood");
  const mood = cleanFilter(moodInput);
  if (moodInput && (!mood || !ALLOWED_MOODS.has(mood))) {
    return productionAssetJson({ error: "Mood tidak termasuk daftar yang diizinkan.", allowedMoods: [...ALLOWED_MOODS] }, 400);
  }

  const goodFor = cleanFilter(incoming.searchParams.get("good_for"));
  const loopInput = incoming.searchParams.get("loop_seamless");
  if (loopInput !== null && loopInput !== "true" && loopInput !== "false") {
    return productionAssetJson({ error: "loop_seamless hanya menerima true atau false." }, 400);
  }
  const fitInput = incoming.searchParams.get("fit_seconds");
  let fitSeconds: number | null = null;
  if (fitInput !== null) {
    const parsed = Number(fitInput);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 3600) {
      return productionAssetJson({ error: "fit_seconds harus berupa angka lebih dari 0 hingga 3600." }, 400);
    }
    fitSeconds = Math.round(parsed * 100) / 100;
  }

  const query = new URLSearchParams({ q, type, page: String(page), per_page: String(perPage) });
  if (mood) query.set("mood", mood);
  if (goodFor) query.set("good_for", goodFor);
  if (loopInput !== null) query.set("loop_seamless", loopInput);
  if (fitSeconds !== null) query.set("fit_seconds", String(fitSeconds));
  if (type === "music") query.set("vocals", "none");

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
      searchId: typeof payload?.search_id === "string" ? payload.search_id : "",
      page: Number(payload?.page) || page,
      totalResults: Number(payload?.total_results) || 0,
      notes: Array.isArray(payload?.notes) ? payload.notes : [],
      relaxedFilters: Array.isArray(payload?.relaxed_filters) ? payload.relaxed_filters : [],
      sounds: sounds.map((sound: any) => {
        const previewFiles = Array.isArray(sound?.preview_files) ? sound.preview_files : [];
        const preview = previewFiles.find((file: any) => file?.type === "mp3" && typeof file?.link === "string")
          || previewFiles.find((file: any) => typeof file?.link === "string");
        const duration = typeof sound?.duration === "number" ? sound.duration
          : typeof sound?.duration_sec === "number" ? sound.duration_sec : null;
        return {
          id: String(sound?.id || ""),
          title: String(sound?.title || "Untitled sound"),
          type: typeof sound?.type === "string" ? sound.type : type,
          duration,
          durationSec: duration,
          bpm: typeof sound?.bpm === "number" ? sound.bpm : null,
          mood: normalizeStringArray(sound?.mood ?? sound?.moods),
          goodFor: normalizeStringArray(sound?.good_for ?? sound?.goodFor),
          loopSeamless: typeof sound?.loop_seamless === "boolean" ? sound.loop_seamless
            : typeof sound?.loopSeamless === "boolean" ? sound.loopSeamless : null,
          fileExtension: typeof sound?.file_extension === "string" ? sound.file_extension : null,
          previewUrl: typeof preview?.link === "string" ? preview.link : null,
          attribution: typeof sound?.attribution === "string" ? sound.attribution : "",
          description: typeof sound?.description === "string" ? sound.description : "",
          tags: normalizeStringArray(sound?.tags, 16),
          soundUrl: typeof sound?.url === "string" ? sound.url : null,
          licenseName: typeof sound?.license?.name === "string" ? sound.license.name : "Soundza Standard License",
          licenseUrl: typeof sound?.license?.url === "string" ? sound.license.url : "https://soundza.com/license",
        };
      }).filter((sound: any) => sound.id),
    }, 200);
  } catch (error) {
    return productionAssetJson({ error: error instanceof Error && error.name === "TimeoutError" ? "Pencarian Soundza melewati batas waktu. Coba lagi." : "Server tidak dapat menghubungi Soundza." }, 502);
  }
};
