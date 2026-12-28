import { STUDIO_VOICE_SHORTLIST } from "../../../src/utils/voiceRouter";

interface Env { ELEVENLABS_API_KEY?: string; }
type ApiVoice = { voice_id: string; name?: string; category?: string; labels?: Record<string,string>; available_for_tiers?: string[] };
type VoiceCheck = { ok: boolean; httpStatus: number; voices: ApiVoice[]; error?: { code?: string; message: string } };

function json(data: unknown, status=200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
  });
}

function safeText(value: unknown): string {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return text
    .replace(/sk[-_][A-Za-z0-9_-]{8,}/gi, "[REDACTED_API_KEY]")
    .replace(/(xi-api-key|authorization|api[_ -]?key)(\\s*[:=]\\s*)[^,;\\s]+/gi, "$1$2[REDACTED]")
    .slice(0, 500);
}

async function fetchVoicePage(apiKey: string, voiceType?: "saved" | "default", nextPageToken?: string): Promise<{ response: Response; payload: any }> {
  const url = new URL("https://api.elevenlabs.io/v2/voices");
  url.searchParams.set("page_size", "100");
  if (voiceType) url.searchParams.set("voice_type", voiceType);
  if (nextPageToken) url.searchParams.set("next_page_token", nextPageToken);
  const response = await fetch(url.toString(), { headers: { "xi-api-key": apiKey } });
  const body = await response.text();
  let payload: any = null;
  try { payload = body ? JSON.parse(body) : null; } catch { payload = body; }
  return { response, payload };
}

function upstreamError(payload: any): { code?: string; message: string } {
  const detail = payload && typeof payload === "object" ? (payload.detail ?? payload.error ?? payload) : payload;
  if (detail && typeof detail === "object") {
    const code = typeof detail.status === "string" ? safeText(detail.status) : (typeof detail.code === "string" ? safeText(detail.code) : undefined);
    const message = typeof detail.message === "string" ? detail.message : typeof detail.detail === "string" ? detail.detail : JSON.stringify(detail);
    return { code, message: safeText(message) || "ElevenLabs tidak memberikan pesan kesalahan." };
  }
  return { message: safeText(detail) || "ElevenLabs tidak memberikan pesan kesalahan." };
}

async function collectVoices(apiKey: string, voiceType?: "saved" | "default"): Promise<VoiceCheck> {
  const voices: ApiVoice[] = [];
  let nextPageToken = "";
  let lastStatus = 200;
  for (let page = 0; page < 10; page += 1) {
    const { response, payload } = await fetchVoicePage(apiKey, voiceType, nextPageToken);
    lastStatus = response.status;
    if (!response.ok) return { ok: false, httpStatus: response.status, voices, error: upstreamError(payload) };
    if (Array.isArray(payload?.voices)) voices.push(...payload.voices);
    if (!payload?.has_more || !payload?.next_page_token || payload.next_page_token === nextPageToken) break;
    nextPageToken = payload.next_page_token;
  }
  return { ok: true, httpStatus: lastStatus, voices };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.ELEVENLABS_API_KEY) return json({ error: "Secret ELEVENLABS_API_KEY belum terpasang pada environment Preview." }, 503);

  const [saved, defaults, unfiltered] = await Promise.all([
    collectVoices(env.ELEVENLABS_API_KEY, "saved"),
    collectVoices(env.ELEVENLABS_API_KEY, "default"),
    collectVoices(env.ELEVENLABS_API_KEY)
  ]);

  const available = new Map<string, ApiVoice>();
  // Prefer the unfiltered account response when it succeeds; otherwise use any successful filtered response.
  const sourceVoices = unfiltered.ok ? unfiltered.voices : [...saved.voices, ...defaults.voices];
  for (const voice of sourceVoices) available.set(voice.voice_id, voice);

  const verificationReport = STUDIO_VOICE_SHORTLIST.map(item => {
    const primary = available.get(item.voiceId);
    const fallback = available.get(item.fallbackCandidateId);
    const fallbackIsPremade = Boolean(fallback && ["premade", "default"].includes(String(fallback.category || "").toLowerCase()));
    return {
      name: item.name,
      gender: item.gender,
      archetype: item.archetype,
      primaryVoice: {
        id: item.voiceId,
        activeInAccount: Boolean(primary),
        accountVoiceName: primary?.name || null,
        category: primary?.category || null,
        availableForTiers: primary?.available_for_tiers || []
      },
      fallbackVoice: {
        candidateId: item.fallbackCandidateId,
        activeInAccount: Boolean(fallback),
        verifiedPremade: fallbackIsPremade,
        accountVoiceName: fallback?.name || null,
        category: fallback?.category || null,
        availableForTiers: fallback?.available_for_tiers || []
      }
    };
  });
  const allPrimaryAvailable = verificationReport.every(row => row.primaryVoice.activeInAccount);
  const allFallbacksVerified = verificationReport.every(row => row.fallbackVoice.verifiedPremade);
  const anyListSucceeded = saved.ok || defaults.ok || unfiltered.ok;

  return json({
    status: anyListSucceeded && allPrimaryAvailable && allFallbacksVerified ? "ALL_VOICES_VERIFIED" : "ACTION_NEEDED",
    checkedAt: new Date().toISOString(),
    note: "Pemeriksaan metadata akun melalui GET /v2/voices. Tidak membuat audio dan tidak menghabiskan kredit TTS. API key dan daftar suara lengkap tidak ditampilkan.",
    diagnostics: {
      saved: { ok: saved.ok, httpStatus: saved.httpStatus, ...(saved.error ? { error: saved.error } : {}), voiceCount: saved.voices.length },
      default: { ok: defaults.ok, httpStatus: defaults.httpStatus, ...(defaults.error ? { error: defaults.error } : {}), voiceCount: defaults.voices.length },
      unfiltered: { ok: unfiltered.ok, httpStatus: unfiltered.httpStatus, ...(unfiltered.error ? { error: unfiltered.error } : {}), voiceCount: unfiltered.voices.length }
    },
    totalVoicesCheckedInAccount: available.size,
    allPrimaryAvailable,
    allFallbacksVerified,
    verificationReport
  });
};
