export type VoiceGender = "male" | "female";
export type PreferredVoiceGender = VoiceGender | "auto";
export type NarrativeArchetype = "investigative" | "storyteller" | "reflective" | "educator";

export interface ShortlistVoice {
  name: string;
  voiceId: string;
  gender: VoiceGender;
  archetype: NarrativeArchetype;
  description: string;
}

export const STUDIO_VOICE_SHORTLIST: ShortlistVoice[] = [
  { name: "Arya", voiceId: "4Fbha95RE4o9qMqI0ZYA", gender: "male", archetype: "investigative", description: "Clear, confident professional Indonesian narrator for complex explainers." },
  { name: "Razaq", voiceId: "vNEgkFQwCXKBqEmf9GPq", gender: "male", archetype: "storyteller", description: "Warm, natural and expressive Indonesian storyteller." },
  { name: "Faishol", voiceId: "V82LXkrF32ESd9TKtMnO", gender: "male", archetype: "reflective", description: "Calm, authoritative baritone for reflective narration." },
  { name: "Mahaputra", voiceId: "v70fYBHUOrHA3AKIBjPq", gender: "male", archetype: "educator", description: "Steady, formal and informative Indonesian news-style voice." },
  { name: "Kalila", voiceId: "Vlt4jqnoS3W7eyQdofEJ", gender: "female", archetype: "investigative", description: "Clear, calm and authoritative Indonesian documentary narrator." },
  { name: "Afifah", voiceId: "fm3HqGDlo86gevNn5sMj", gender: "female", archetype: "storyteller", description: "Warm, natural and friendly Indonesian storyteller." },
  { name: "Serena", voiceId: "fpsPI3vlnQ0anCTPiHk5", gender: "female", archetype: "reflective", description: "Warm, gentle and expressive Indonesian narrator." },
  { name: "Irma", voiceId: "NDafJhAiP86TdSmualT9", gender: "female", archetype: "educator", description: "Calm Indonesian teacher voice with careful pronunciation." }
];

export interface VoiceRoute {
  voice: ShortlistVoice;
  alternate: ShortlistVoice;
  archetype: NarrativeArchetype;
  preferredGender: PreferredVoiceGender;
  resolvedGender: VoiceGender;
  reason: string;
}

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function includesAny(value: string, terms: string[]): boolean {
  return terms.some(term => value.includes(term));
}

export function inferNarrativeArchetype(category: string, narrativeStyle: string): NarrativeArchetype {
  const cat = normalize(category);
  const style = normalize(narrativeStyle);
  const combined = cat + " " + style;

  if (includesAny(combined, ["investigasi", "investigative", "mystery", "misteri", "detective", "detektif", "contrarian", "fakta mengejutkan", "sains", "science", "konten buatan ai", "kesehatan", "health"])) {
    return "investigative";
  }
  if (includesAny(combined, ["storytelling santai", "storyteller", "slice of life", "slice-of-life", "object pov", "pov", "humor", "komedi", "gaya hidup", "lifestyle", "fesyen", "fashion", "perjalanan", "travel", "hangat dan santai"])) {
    return "storyteller";
  }
  if (includesAny(combined, ["motivasi", "motivation", "refleksi", "reflective", "filosofi", "philosophy", "kontemplatif", "alam", "nature", "seni kreatif", "creative arts", "hewan", "pets", "tarian", "dance"])) {
    return "reflective";
  }
  return "educator";
}

function resolveGender(category: string, preferredGender: PreferredVoiceGender): VoiceGender {
  if (preferredGender !== "auto") return preferredGender;
  const cat = normalize(category);
  return includesAny(cat, ["fesyen", "fashion", "makanan", "food", "hewan", "pets", "humor", "komedi"]) ? "female" : "male";
}

export function selectVoiceByNarrative(params: {
  category: string;
  narrativeStyle: string;
  preferredGender?: PreferredVoiceGender;
}): VoiceRoute {
  const preferredGender = params.preferredGender || "auto";
  const archetype = inferNarrativeArchetype(params.category, params.narrativeStyle);
  const resolvedGender = resolveGender(params.category, preferredGender);
  const voice = STUDIO_VOICE_SHORTLIST.find(item => item.archetype === archetype && item.gender === resolvedGender);
  const alternate = STUDIO_VOICE_SHORTLIST.find(item => item.archetype === archetype && item.gender !== resolvedGender);
  if (!voice || !alternate) throw new Error("Konfigurasi Voice Router tidak lengkap untuk " + archetype + ".");
  return {
    voice,
    alternate,
    archetype,
    preferredGender,
    resolvedGender,
    reason: "Archetype " + archetype + " dipilih dari kategori dan gaya narasi; gender " + resolvedGender + (preferredGender === "auto" ? " ditentukan otomatis dari kategori." : " mengikuti preferensi pengguna.")
  };
}

export function getStudioVoiceById(voiceId: string): ShortlistVoice | undefined {
  return STUDIO_VOICE_SHORTLIST.find(voice => voice.voiceId === voiceId);
}
