import { STUDIO_VOICE_SHORTLIST } from "../../../src/utils/voiceRouter";

interface Env { ELEVENLABS_API_KEY?: string; }
type ApiVoice = { voice_id: string; name?: string; category?: string; labels?: Record<string,string>; available_for_tiers?: string[] };

function json(data: unknown, status=200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" }
  });
}

async function collectVoices(apiKey: string, voiceType: "saved" | "default"): Promise<ApiVoice[]> {
  const voices: ApiVoice[] = [];
  let nextPageToken = "";
  for (let page = 0; page < 10; page += 1) {
    const url = new URL("https://api.elevenlabs.io/v2/voices");
    url.searchParams.set("page_size", "100");
    url.searchParams.set("voice_type", voiceType);
    if (nextPageToken) url.searchParams.set("next_page_token", nextPageToken);
    const response = await fetch(url.toString(), { headers: { "xi-api-key": apiKey } });
    if (!response.ok) throw new Error("ElevenLabs voices endpoint returned HTTP " + response.status + ".");
    const payload = await response.json() as { voices?: ApiVoice[]; has_more?: boolean; next_page_token?: string | null };
    if (Array.isArray(payload.voices)) voices.push(...payload.voices);
    if (!payload.has_more || !payload.next_page_token || payload.next_page_token === nextPageToken) break;
    nextPageToken = payload.next_page_token;
  }
  return voices;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.ELEVENLABS_API_KEY) return json({ error: "Secret ELEVENLABS_API_KEY belum terpasang pada environment Preview." }, 503);

  try {
    const [savedVoices, defaultVoices] = await Promise.all([
      collectVoices(env.ELEVENLABS_API_KEY, "saved"),
      collectVoices(env.ELEVENLABS_API_KEY, "default")
    ]);
    const available = new Map<string, ApiVoice>();
    for (const voice of [...savedVoices, ...defaultVoices]) available.set(voice.voice_id, voice);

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
    return json({
      status: allPrimaryAvailable && allFallbacksVerified ? "ALL_VOICES_VERIFIED" : "ACTION_NEEDED",
      checkedAt: new Date().toISOString(),
      note: "Pemeriksaan metadata akun melalui GET /v2/voices. Tidak membuat audio dan tidak menghabiskan kredit TTS. Endpoint ini tidak mengembalikan API key atau daftar suara lengkap.",
      totalVoicesCheckedInAccount: available.size,
      allPrimaryAvailable,
      allFallbacksVerified,
      verificationReport
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Verifikasi suara gagal." }, 502);
  }
};
