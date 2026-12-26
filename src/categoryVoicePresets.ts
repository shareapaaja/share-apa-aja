// Temporary Free-tier compatibility map using ElevenLabs Default (premade) voices.
// These defaults are only available to accounts created before March 2026 and are scheduled
// to expire on 2026-12-31. Replace this map after verifying the account's Free API eligibility.
export interface CategoryVoicePreset {
  voiceId: string;
  voiceName: string;
  altVoiceId: string;
  altVoiceName: string;
}

export const CATEGORY_VOICE_PRESETS: Record<string, CategoryVoicePreset> = {
  "Alam": { voiceId: "CwhRBWXzGAHq8TQ4Fs17", voiceName: "Roger · Warm Narrator", altVoiceId: "JBFqnCBsd6RMkjVDRZzb", altVoiceName: "George · Crisp Baritone" },
  "Fesyen & Kecantikan": { voiceId: "FGY2WhTYpPnrIDTdsKH5", voiceName: "Laura · Clear Narrator", altVoiceId: "Xb7hH8MSUJpSbSDYk0k2", altVoiceName: "Alice · Polished Narrator" },
  "Gaya Hidup": { voiceId: "XrExE9yKIg1WjnnlVkGX", voiceName: "Matilda · Friendly Voice", altVoiceId: "bIHbv24MWmeRgasZH58o", altVoiceName: "Will · Relaxed Voice" },
  "Hewan Peliharaan": { voiceId: "IKne3meq5aSn9XLyUdCD", voiceName: "Charlie · Expressive Voice", altVoiceId: "SAz9YHcvj6GT2YYXdXww", altVoiceName: "River · Bright Voice" },
  "Humor": { voiceId: "N2lVS1w4EtoT3dr4eOWO", voiceName: "Callum · Husky Character", altVoiceId: "SOYHLrjzK2X1ezoPC6cr", altVoiceName: "Harry · Character Voice" },
  "Kesehatan & Kebugaran": { voiceId: "onwK4e9ZLuTAKqWW03F9", voiceName: "Daniel · Authoritative Narrator", altVoiceId: "cgSgspJ2msm6clMCkdW9", altVoiceName: "Jessica · Clear Narrator" },
  "Konten Buatan AI": { voiceId: "JBFqnCBsd6RMkjVDRZzb", voiceName: "George · Crisp Baritone", altVoiceId: "nPczCjzI2devNBz1zQrb", altVoiceName: "Brian · Deep Voice" },
  "Makanan & Minuman": { voiceId: "pFZP5JQG7iQjIQuC4Bku", voiceName: "Lily · Warm Narrator", altVoiceId: "XrExE9yKIg1WjnnlVkGX", altVoiceName: "Matilda · Friendly Voice" },
  "Olahraga": { voiceId: "TX3LPaxmHKxFdv7VOQHJ", voiceName: "Liam · Energetic Voice", altVoiceId: "bIHbv24MWmeRgasZH58o", altVoiceName: "Will · Relaxed Voice" },
  "Perjalanan": { voiceId: "CwhRBWXzGAHq8TQ4Fs17", voiceName: "Roger · Warm Narrator", altVoiceId: "SAz9YHcvj6GT2YYXdXww", altVoiceName: "River · Bright Voice" },
  "Seni Kreatif": { voiceId: "pFZP5JQG7iQjIQuC4Bku", voiceName: "Lily · Warm Narrator", altVoiceId: "Xb7hH8MSUJpSbSDYk0k2", altVoiceName: "Alice · Polished Narrator" },
  "Tarian": { voiceId: "cgSgspJ2msm6clMCkdW9", voiceName: "Jessica · Clear Narrator", altVoiceId: "N2lVS1w4EtoT3dr4eOWO", altVoiceName: "Callum · Husky Character" }
};

const aliases: Record<string, string> = {
  "nature": "Alam", "fashion": "Fesyen & Kecantikan", "fashion & beauty": "Fesyen & Kecantikan",
  "lifestyle": "Gaya Hidup", "pets": "Hewan Peliharaan", "health": "Kesehatan & Kebugaran",
  "health & fitness": "Kesehatan & Kebugaran", "ai": "Konten Buatan AI", "food": "Makanan & Minuman",
  "food & drink": "Makanan & Minuman", "sports": "Olahraga", "travel": "Perjalanan",
  "creative arts": "Seni Kreatif", "art": "Seni Kreatif", "dance": "Tarian", "comedy": "Humor"
};

export function getCategoryVoicePreset(category: string, narrativeStyle = "Natural", ideaTitle = ""): CategoryVoicePreset & { mainVoiceId: string; mainVoiceName: string; selectedBy: "main" | "alternate" } {
  const value = category.toLowerCase().replace(/\\s+/g, " ").trim();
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
