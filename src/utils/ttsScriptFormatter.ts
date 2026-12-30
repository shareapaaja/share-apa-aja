export type TtsTone = "hook" | "warning" | "story" | "cta";
export interface FormattedSceneScript {
  sceneId: number;
  displayText: string;
  ttsText: string;
  recommendedStability: number;
  recommendedStyle: number;
}
const FORMAL_TO_SPOKEN: Array<[RegExp, string]> = [
  [/\bterlihat\b/gi, "kelihatan"],
  [/\btidak\b/gi, "nggak"],
  [/\bsaja\b/gi, "aja"],
  [/\bmemenuhi ketentuan ini\b/gi, "lolos aturan ini"],
  [/\bsaat ini\b/gi, "sekarang"],
  [/\bnamun\b/gi, "tapi"],
  [/\boleh sebab itu\b/gi, "makanya"],
  [/\btersebut\b/gi, "itu"],
];
const VOICE_PRESETS: Record<TtsTone, { recommendedStability: number; recommendedStyle: number }> = {
  hook: { recommendedStability: 0.28, recommendedStyle: 0.50 },
  warning: { recommendedStability: 0.30, recommendedStyle: 0.45 },
  story: { recommendedStability: 0.32, recommendedStyle: 0.35 },
  cta: { recommendedStability: 0.29, recommendedStyle: 0.40 },
};
export function formatTtsText(rawText: string, tone: TtsTone = "story"): string {
  const leading = rawText.match(/^\s*/)?.[0] || "";
  const trailing = rawText.match(/\s*$/)?.[0] || "";
  let ttsText = rawText.slice(leading.length, rawText.length - trailing.length || undefined);
  for (const [pattern, replacement] of FORMAL_TO_SPOKEN) ttsText = ttsText.replace(pattern, replacement);
  ttsText = ttsText.replace(/^(Dari luar|Yang bahaya|Masalahnya|Faktanya|Bayangin|Padahal|Ternyata)\b(?![.,!?…])/i, "$1...");
  ttsText = ttsText.replace(/\b(tahu nggak|pernah kepikiran|kok bisa)\b(?![?])/gi, "$1?");
  if (tone === "warning" && /^Ternyata\b/i.test(ttsText) && /\.$/.test(ttsText)) ttsText = ttsText.slice(0, -1) + "!";
  return leading + ttsText + trailing;
}
export function formatSceneForElevenLabs(sceneId: number, rawNarration: string, tone: TtsTone = "story"): FormattedSceneScript {
  const preset = VOICE_PRESETS[tone];
  return { sceneId, displayText: rawNarration, ttsText: formatTtsText(rawNarration, tone), ...preset };
}
