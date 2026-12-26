export interface CategoryVoicePreset {
  voiceName: string;
  altVoiceName: string;
  baseRate: number;
  basePitch: "low" | "natural" | "slightly-high";
}

export const CATEGORY_VOICE_PRESETS: Record<string, CategoryVoicePreset> = {
  "Alam": { voiceName: "Charon", altVoiceName: "Gacrux", baseRate: 0.95, basePitch: "low" },
  "Fesyen & Kecantikan": { voiceName: "Aoede", altVoiceName: "Zephyr", baseRate: 1.02, basePitch: "slightly-high" },
  "Gaya Hidup": { voiceName: "Achird", altVoiceName: "Callirrhoe", baseRate: 1.00, basePitch: "natural" },
  "Hewan Peliharaan": { voiceName: "Sulafat", altVoiceName: "Puck", baseRate: 1.00, basePitch: "slightly-high" },
  "Humor": { voiceName: "Puck", altVoiceName: "Laomedeia", baseRate: 1.06, basePitch: "slightly-high" },
  "Kesehatan & Kebugaran": { voiceName: "Orus", altVoiceName: "Kore", baseRate: 0.98, basePitch: "low" },
  "Konten Buatan AI": { voiceName: "Kore", altVoiceName: "Charon", baseRate: 1.05, basePitch: "natural" },
  "Makanan & Minuman": { voiceName: "Despina", altVoiceName: "Algieba", baseRate: 1.00, basePitch: "natural" },
  "Olahraga": { voiceName: "Fenrir", altVoiceName: "Pulcherrima", baseRate: 1.05, basePitch: "slightly-high" },
  "Perjalanan": { voiceName: "Sadaltager", altVoiceName: "Aoede", baseRate: 0.95, basePitch: "natural" },
  "Seni Kreatif": { voiceName: "Enceladus", altVoiceName: "Gacrux", baseRate: 0.96, basePitch: "low" },
  "Tarian": { voiceName: "Sadachbia", altVoiceName: "Leda", baseRate: 0.98, basePitch: "natural" }
};

export const GEMINI_PREBUILT_VOICES = [
  "Achernar", "Achird", "Algenib", "Algieba", "Alnilam", "Aoede",
  "Autonoe", "Callirrhoe", "Charon", "Despina", "Enceladus", "Erinome",
  "Fenrir", "Gacrux", "Iapetus", "Kore", "Laomedeia", "Leda", "Orus",
  "Puck", "Pulcherrima", "Rasalgethi", "Sadachbia", "Sadaltager",
  "Schedar", "Sulafat", "Umbriel", "Vindemiatrix", "Zephyr", "Zubenelgenubi"
] as const;

export function getCategoryVoicePreset(category: string): CategoryVoicePreset {
  const value = category.toLowerCase().replace(/\\s+/g, " ").trim();
  const aliases: Record<string, string> = {
    "nature": "Alam", "fashion": "Fesyen & Kecantikan", "fashion & beauty": "Fesyen & Kecantikan",
    "lifestyle": "Gaya Hidup", "pets": "Hewan Peliharaan", "health": "Kesehatan & Kebugaran",
    "health & fitness": "Kesehatan & Kebugaran", "ai": "Konten Buatan AI", "food": "Makanan & Minuman",
    "food & drink": "Makanan & Minuman", "sports": "Olahraga", "travel": "Perjalanan",
    "creative arts": "Seni Kreatif", "art": "Seni Kreatif", "dance": "Tarian", "comedy": "Humor"
  };
  const key = aliases[value] || Object.keys(CATEGORY_VOICE_PRESETS).find(name => name.toLowerCase() === value);
  return (key && CATEGORY_VOICE_PRESETS[key]) || CATEGORY_VOICE_PRESETS["Gaya Hidup"];
}
