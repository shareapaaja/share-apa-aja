export type VoiceGender = "male" | "female";
export type VoiceSelectionMode = "auto" | VoiceGender | "manual";
export type NarrativeArchetype = "investigative" | "storyteller" | "reflective" | "educator";

export interface ShortlistVoice {
  name: string;
  voiceId: string;
  gender: VoiceGender;
  archetype: NarrativeArchetype;
  fallbackCandidateId: string;
  description: string;
}

export const STUDIO_VOICE_SHORTLIST: ShortlistVoice[] = [
  { name: "Arya", voiceId: "4Fbha95RE4o9qMqI0ZYA", gender: "male", archetype: "investigative", fallbackCandidateId: "pNInz6obpgDQGcFmaJgB", description: "Artikulasi tajam dan percaya diri untuk investigasi, teknologi, dan sains." },
  { name: "Razaq", voiceId: "vNEgkFQwCXKBqEmf9GPq", gender: "male", archetype: "storyteller", fallbackCandidateId: "N2lVS1w4EtoT3dr4eOWO", description: "Hangat, akrab, dan ekspresif untuk storytelling, humor, dan gaya hidup." },
  { name: "Faishol", voiceId: "V82LXkrF32ESd9TKtMnO", gender: "male", archetype: "reflective", fallbackCandidateId: "nPczCjzI2devNBz1zQrb", description: "Bariton tenang dan berwibawa untuk motivasi, alam, dan seni." },
  { name: "Mahaputra", voiceId: "v70fYBHUOrHA3AKIBjPq", gender: "male", archetype: "educator", fallbackCandidateId: "pNInz6obpgDQGcFmaJgB", description: "Formal, stabil, dan informatif untuk berita, fakta, dan tutorial." },
  { name: "Kalila", voiceId: "Vlt4jqnoS3W7eyQdofEJ", gender: "female", archetype: "investigative", fallbackCandidateId: "EXAVITQu4vr4xnSDxMaL", description: "Jernih, tenang, dan berwibawa untuk dokumenter, kesehatan, dan analisis." },
  { name: "Afifah", voiceId: "fm3HqGDlo86gevNn5sMj", gender: "female", archetype: "storyteller", fallbackCandidateId: "bGaKvR4THReUZODDdyNB", description: "Ramah, hangat, dan natural untuk storytelling, explainer, fesyen, dan gaya hidup." },
  { name: "Serena", voiceId: "fpsPI3vlnQ0anCTPiHk5", gender: "female", archetype: "reflective", fallbackCandidateId: "XrExE9yKIg1WjnnlVkGX", description: "Hangat, lembut, dan menyentuh untuk motivasi dan refleksi." },
  { name: "Irma", voiceId: "NDafJhAiP86TdSmualT9", gender: "female", archetype: "educator", fallbackCandidateId: "EXAVITQu4vr4xnSDxMaL", description: "Pelafalan hati-hati dan bertempo jelas untuk tutorial dan edukasi." }
];

export interface VoiceSelectionState {
  mode: VoiceSelectionMode;
  lockedVoiceId?: string;
}

export interface VoiceRoute {
  voice: ShortlistVoice;
  alternate: ShortlistVoice;
  archetype: NarrativeArchetype;
  preferredGender: VoiceGender | "auto";
  resolvedGender: VoiceGender;
  reason: string;
  isManual: boolean;
}

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function countMatches(value: string, pattern: RegExp): number {
  return Math.min(2, (value.match(pattern) || []).length);
}

export function resolveProjectVoice(params: {
  category: string;
  narrativeStyle: string;
  fullScriptText: string;
  selectionState: VoiceSelectionState;
}): VoiceRoute {
  const { category, narrativeStyle, fullScriptText, selectionState } = params;
  const locked = selectionState.mode === "manual" && selectionState.lockedVoiceId
    ? STUDIO_VOICE_SHORTLIST.find(v => v.voiceId === selectionState.lockedVoiceId)
    : undefined;
  if (locked) {
    const alternate = STUDIO_VOICE_SHORTLIST.find(v => v.archetype === locked.archetype && v.gender !== locked.gender)!;
    return { voice: locked, alternate, archetype: locked.archetype, preferredGender: locked.gender, resolvedGender: locked.gender, reason: "Suara dikunci secara manual pada proyek.", isManual: true };
  }

  const cat = normalize(category), style = normalize(narrativeStyle), script = normalize(fullScriptText);
  const scores: Record<NarrativeArchetype, number> = { investigative: 0, storyteller: 0, reflective: 0, educator: 0 };
  if (/(ai|kesehatan|siber|keuangan|bisnis|sains|teknologi)/.test(cat)) scores.investigative += 3;
  if (/(humor|gaya hidup|fesyen|kecantikan|fashion|travel|perjalanan)/.test(cat)) scores.storyteller += 3;
  if (/(alam|seni|hewan|tarian|filosofi)/.test(cat)) scores.reflective += 3;
  if (/(olahraga|makanan|minuman|berita|tutorial|edukasi)/.test(cat)) scores.educator += 3;
  if (/(investigasi|investigative|mystery|misteri|detective|detektif|contrarian|fakta mengejutkan)/.test(style)) scores.investigative += 3;
  if (/(storytelling|slice|pov|humor|santai|komedi)/.test(style)) scores.storyteller += 3;
  if (/(motivasi|refleksi|reflective|filosofi|kontemplatif)/.test(style)) scores.reflective += 3;
  if (/(berita|tutorial|edukasi|langkah demi langkah|fakta)/.test(style)) scores.educator += 3;
  scores.investigative += countMatches(script, /(bocor|kejanggalan|risiko|ancaman|studi|data|fakta|medis|peretas|siber)/g);
  scores.storyteller += countMatches(script, /(bayangin|ternyata|lucu|kebiasaan|tren|sehari hari|cerita|pengalaman)/g);
  scores.reflective += countMatches(script, /(makna|perjuangan|tenang|hati|impian|filosofi|alam|harapan|renungan)/g);
  scores.educator += countMatches(script, /(langkah|cara kerja|pertama|kedua|ketiga|contoh|kesimpulan|tutorial)/g);

  const archetypes: NarrativeArchetype[] = ["investigative", "storyteller", "reflective", "educator"];
  const archetype = archetypes.reduce((best, current) => scores[current] > scores[best] ? current : best, "educator");
  const mode = selectionState.mode;
  const resolvedGender: VoiceGender = mode === "male" || mode === "female"
    ? mode
    : /(fesyen|fashion|kecantikan|makanan|minuman|hewan|pets|parenting|kuliner)/.test(cat) ? "female" : "male";
  const voice = STUDIO_VOICE_SHORTLIST.find(v => v.archetype === archetype && v.gender === resolvedGender)!;
  const alternate = STUDIO_VOICE_SHORTLIST.find(v => v.archetype === archetype && v.gender !== resolvedGender)!;
  return { voice, alternate, archetype, preferredGender: mode === "manual" ? "auto" : mode, resolvedGender, reason: "Kategori dan gaya narasi berbobot +3; indikator naskah menjadi penyesuaian pendukung maksimal +2.", isManual: false };
}

export function selectVoiceByNarrative(params: { category: string; narrativeStyle: string; preferredGender?: VoiceGender | "auto"; scriptText?: string }): VoiceRoute {
  return resolveProjectVoice({
    category: params.category,
    narrativeStyle: params.narrativeStyle,
    fullScriptText: params.scriptText || "",
    selectionState: { mode: params.preferredGender || "auto" }
  });
}

export function getStudioVoiceById(voiceId: string): ShortlistVoice | undefined {
  return STUDIO_VOICE_SHORTLIST.find(voice => voice.voiceId === voiceId);
}
