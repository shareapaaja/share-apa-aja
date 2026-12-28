export type VoiceGender = "male" | "female";
export type VoiceSelectionMode = "auto" | VoiceGender | "manual";
export type NarrativeArchetype = "investigative" | "storyteller" | "reflective" | "educator";

export interface ShortlistVoice {
  name: string;
  voiceId: string;
  gender: VoiceGender;
  archetype: NarrativeArchetype;
  /** Empty by design: the Studio must never silently substitute an unapproved voice. */
  fallbackCandidateId: string;
  description: string;
}

export const STUDIO_VOICE_SHORTLIST: ShortlistVoice[] = [
  { name: "Anjani", voiceId: "52LXmmR0nGnIcDs1TL3f", gender: "female", archetype: "storyteller", fallbackCandidateId: "", description: "Ramah, muda, dan natural untuk storytelling yang terasa dekat." },
  { name: "Gavrila", voiceId: "gjhfBUoH6DHh0DG1X4u0", gender: "female", archetype: "educator", fallbackCandidateId: "", description: "Jelas, tenang, dan suportif untuk penjelasan edukatif." },
  { name: "Kira", voiceId: "gmnazjXOFoOcWA59sd5m", gender: "female", archetype: "storyteller", fallbackCandidateId: "", description: "Muda, cerah, dan ekspresif untuk cerita serta konten ringan." },
  { name: "Mila", voiceId: "JHVoEhIATOgU9MXpfMYg", gender: "female", archetype: "reflective", fallbackCandidateId: "", description: "Hangat, lembut, dan tenang untuk narasi reflektif." },
  { name: "Aita", voiceId: "k5eTzx1VYYlp6BE39Qrj", gender: "female", archetype: "educator", fallbackCandidateId: "", description: "Netral dan jelas untuk informasi serta edukasi." },
  { name: "Maya", voiceId: "U3dExJoUNcmTY5H6GMuG", gender: "female", archetype: "storyteller", fallbackCandidateId: "", description: "Hangat dan bersahabat untuk storytelling dan narasi promosi." },
  { name: "Meraki", voiceId: "OKanSStS6li6xyU1WdXa", gender: "female", archetype: "reflective", fallbackCandidateId: "", description: "Tenang dan lembut untuk kisah emosional dan refleksi." },
  { name: "Nilasari", voiceId: "NPDHDOOQCSyifTJZOe6J", gender: "female", archetype: "investigative", fallbackCandidateId: "", description: "Artikulasi natural dan jelas untuk dokumenter, fakta, dan analisis." },
  { name: "Cahaya", voiceId: "iWydkXKoiVtvdn4vLKp9", gender: "female", archetype: "storyteller", fallbackCandidateId: "", description: "Segar, muda, dan engaging untuk narasi media sosial." },
  { name: "Putri Maharani", voiceId: "I7sakys8pBZ1Z5f0UhT9", gender: "female", archetype: "storyteller", fallbackCandidateId: "", description: "Hangat dan ekspresif; memiliki label aksen Jawa." },
  { name: "Zephlyn", voiceId: "3mAVBNEqop5UbHtD8oxQ", gender: "male", archetype: "investigative", fallbackCandidateId: "", description: "Tenang dan terukur untuk berita serta narasi dokumenter; memiliki label aksen Bali." },
  { name: "Dakocan", voiceId: "plgKUYgnlZ1DCNh54DwJ", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Ekspresif dan ceria untuk storytelling serta konten kasual." },
  { name: "Pratama", voiceId: "q8qwd1jY2jS3AWOBeq25", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Percaya diri dan hangat untuk hiburan serta narasi sosial media." },
  { name: "Bram", voiceId: "X8n8hOy3e8VLQnHTUcc5", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Hangat dan ekspresif untuk cerita yang terasa akrab." },
  { name: "Bian", voiceId: "1k39YpzqXZn52BgyLyGO", gender: "male", archetype: "educator", fallbackCandidateId: "", description: "Netral, tenang, dan jelas untuk penjelasan informatif." },
  { name: "Mahaputra", voiceId: "v70fYBHUOrHA3AKIBjPq", gender: "male", archetype: "educator", fallbackCandidateId: "", description: "Stabil dan formal untuk berita, fakta, serta tutorial." },
  { name: "Putra", voiceId: "RWiGLY9uXI70QL540WNd", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Lancar, jelas, dan engaging untuk narasi." },
  { name: "Andi", voiceId: "TMvmhlKUioQA4U7LOoko", gender: "male", archetype: "educator", fallbackCandidateId: "", description: "Ramah, jelas, dan tenang untuk penjelasan profesional." },
  { name: "Fahri", voiceId: "m7NzQFdnASMlK36dQy11", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Storyteller Indonesia yang jelas, hangat, dan ekspresif." },
  { name: "Vik", voiceId: "DxHSoSfqjcPfPbzWJ8Va", gender: "male", archetype: "storyteller", fallbackCandidateId: "", description: "Narator Indonesia yang ekspresif dan energik." }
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
function chooseAlternate(voice: ShortlistVoice): ShortlistVoice {
  return STUDIO_VOICE_SHORTLIST.find(v => v.archetype === voice.archetype && v.gender !== voice.gender && v.voiceId !== voice.voiceId)
    || STUDIO_VOICE_SHORTLIST.find(v => v.gender !== voice.gender && v.voiceId !== voice.voiceId)
    || STUDIO_VOICE_SHORTLIST.find(v => v.voiceId !== voice.voiceId)!;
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
    const alternate = chooseAlternate(locked);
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

  const matchingArchetype = STUDIO_VOICE_SHORTLIST.filter(v => v.archetype === archetype);
  const genderCandidates = matchingArchetype.filter(v => v.gender === resolvedGender);
  const voice = genderCandidates[0] || STUDIO_VOICE_SHORTLIST.find(v => v.gender === resolvedGender) || matchingArchetype[0] || STUDIO_VOICE_SHORTLIST[0];
  const alternate = chooseAlternate(voice);
  return {
    voice,
    alternate,
    archetype,
    preferredGender: mode === "manual" ? "auto" : mode,
    resolvedGender: voice.gender,
    reason: "Kategori dan gaya narasi berbobot +3; indikator naskah menjadi penyesuaian pendukung maksimal +2. Pemilihan dibatasi pada 20 voice favorit.",
    isManual: false
  };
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
