export interface CategoryVoicePreset {
  voiceId: string;
  voiceName: string;
  altVoiceId: string;
  altVoiceName: string;
}

export const CATEGORY_VOICE_PRESETS: Record<string, CategoryVoicePreset> = {
  "Alam": { voiceId: "lyigJS4DAMlVLRK3RMtF", voiceName: "Ikhsan · Deep & Narrative Friendly", altVoiceId: "NxvsKLJhNyKMipzpwdik", altVoiceName: "Sofyan · Neutral, Calm Storyteller" },
  "Fesyen & Kecantikan": { voiceId: "WOu9w95UCPOC5uFz9hCE", voiceName: "Lia · Sweet, Friendly and Expressive", altVoiceId: "IT0ii7s3YIrz49P3hbkF", altVoiceName: "Maysha · Indonesian Storyteller" },
  "Gaya Hidup": { voiceId: "Om57ag5yxmqd8BMDQ4A0", voiceName: "Faw · Casual Indonesian Storyteller", altVoiceId: "i7MffmMHvKSkDidp3iXj", altVoiceName: "Masfi · Relaxed Expressive Storyteller" },
  "Hewan Peliharaan": { voiceId: "BxH8oMlxtmhtFrSd6Ni9", voiceName: "Tom · Casual and Energetic", altVoiceId: "po3EWqr6IHNRYEGVsyEd", altVoiceName: "Djie · Happy & Friendly Storyteller" },
  "Humor": { voiceId: "La9OM6XUwkImmiDoC5Fk", voiceName: "Kang Dede · Casual Bahasa Storyteller", altVoiceId: "Yd6s4XQggRRfViJo1St1", altVoiceName: "Uweb · Energetic & Expressive" },
  "Kesehatan & Kebugaran": { voiceId: "4Fbha95RE4o9qMqI0ZYA", voiceName: "Arya · Professional Narrator", altVoiceId: "cfq3CrS425qXcFpdd4nq", altVoiceName: "mapharahapp · Warm & Friendly" },
  "Konten Buatan AI": { voiceId: "m7NzQFdnASMlK36dQy11", voiceName: "Fahri · Clear Indonesian Storyteller", altVoiceId: "DxHSoSfqjcPfPbzWJ8Va", altVoiceName: "Vik · Expressive Indonesian Narrator" },
  "Makanan & Minuman": { voiceId: "3cseTG8NPjP78Lh86mVs", voiceName: "Puspita · Indonesian Female Narrator", altVoiceId: "vNEgkFQwCXKBqEmf9GPq", altVoiceName: "Razaq · Warm Indonesian Storyteller" },
  "Olahraga": { voiceId: "DxHSoSfqjcPfPbzWJ8Va", voiceName: "Vik · Expressive Indonesian Narrator", altVoiceId: "Yd6s4XQggRRfViJo1St1", altVoiceName: "Uweb · Energetic & Expressive" },
  "Perjalanan": { voiceId: "fJFTgEXSLHRYdvdhTs3z", voiceName: "Badil · Warm Cinematic Storyteller", altVoiceId: "YhG8p25E84IIe69ViSuj", altVoiceName: "Reksa · Calm, Soothing, Warm" },
  "Seni Kreatif": { voiceId: "Vlt4jqnoS3W7eyQdofEJ", voiceName: "KALILA · Clear Indonesian Female", altVoiceId: "GYiv9PZ0FU2famYauo1J", altVoiceName: "Rian · Soft Storyteller" },
  "Tarian": { voiceId: "Jz5a3kMVu2gGdE9NtUg4", voiceName: "ALFI · Cheerful & Enthusiastic", altVoiceId: "zHi6yHEvpTDr2wpMhxSb", altVoiceName: "Dayyana · Motion Content & Social Media" }
};

const aliases: Record<string, string> = {
  "nature": "Alam", "fashion": "Fesyen & Kecantikan", "fashion & beauty": "Fesyen & Kecantikan",
  "lifestyle": "Gaya Hidup", "pets": "Hewan Peliharaan", "health": "Kesehatan & Kebugaran",
  "health & fitness": "Kesehatan & Kebugaran", "ai": "Konten Buatan AI", "food": "Makanan & Minuman",
  "food & drink": "Makanan & Minuman", "sports": "Olahraga", "travel": "Perjalanan",
  "creative arts": "Seni Kreatif", "art": "Seni Kreatif", "dance": "Tarian", "comedy": "Humor"
};

export function getCategoryVoicePreset(category: string, narrativeStyle = "Natural", ideaTitle = ""): CategoryVoicePreset & { mainVoiceId: string; mainVoiceName: string; selectedBy: "main" | "alternate" } {
  const value = category.toLowerCase().replace(/\s+/g, " ").trim();
  const key = aliases[value] || Object.keys(CATEGORY_VOICE_PRESETS).find(name => name.toLowerCase() === value);
  const preset = (key && CATEGORY_VOICE_PRESETS[key]) || CATEGORY_VOICE_PRESETS["Gaya Hidup"];
  const seed = (key || category) + "|" + narrativeStyle.toLowerCase() + "|" + ideaTitle.toLowerCase();
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const alternate = (hash % 2) === 1;
  return alternate
    ? { ...preset, mainVoiceId: preset.voiceId, mainVoiceName: preset.voiceName, voiceId: preset.altVoiceId, voiceName: preset.altVoiceName, selectedBy: "alternate" }
    : { ...preset, mainVoiceId: preset.voiceId, mainVoiceName: preset.voiceName, selectedBy: "main" };
}

export function getElevenLabsVoiceById(voiceId: string): { voiceId: string; voiceName: string } | undefined {
  for (const preset of Object.values(CATEGORY_VOICE_PRESETS)) {
    if (preset.voiceId === voiceId) return { voiceId, voiceName: preset.voiceName };
    if (preset.altVoiceId === voiceId) return { voiceId, voiceName: preset.altVoiceName };
  }
  return undefined;
}
