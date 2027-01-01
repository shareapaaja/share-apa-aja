export const PIXEL_VERSE_VISUAL_STYLE = {
  schemaVersion: "1.0.0",
  presetId: "pixel-verse-hybrid",
  name: "Pixel-Verse Hybrid",
  format: "Hybrid 2D Motion Comic · Cinematic Intensity",
  palette: {
    primary: "#ff4fa3",
    deepPurple: "#211238",
    nearBlack: "#171020",
    highlight: "#ffffff",
    dangerAccent: "#ff6b4a",
    warmAccent: "#ffbf69"
  },
  linework: "thick, crisp, aliased black comic-ink outlines",
  shading: "prominent Ben-Day dot halftone with crisp 2D cel-shading",
  texture: "subtle retro pixel texture; preserve readable silhouettes",
  highlights: "restrained glossy cartoon highlights, never photorealistic",
  composition: "story-first framing; establish location, action and important objects; close-up only when the narration requires it",
  motion: "smooth cinematic camera moves, restrained parallax and readable 2D puppet/object motion; comic FX only on meaningful narrative beats",
  continuity: "preserve character identity, clothing, object shape, scene geography, palette and illustration treatment across shots",
  constraints: [
    "2D illustrated motion-comic aesthetic",
    "no photorealism",
    "no 3D render aesthetic",
    "no watercolor",
    "no generic corporate vector style",
    "no unnecessary face close-ups",
    "no text, captions, logos or watermarks inside generated images"
  ],
  narrativeOverrides: {
    danger: "retain the magenta/deep-purple identity while allowing restrained red/amber warning accents and darker dramatic shadows",
    factualExplainer: "keep diagrams and anatomy legible and factually clear without abandoning the comic ink, halftone and cel-shading treatment"
  }
} as const;

export type PixelVerseVisualStyle = typeof PIXEL_VERSE_VISUAL_STYLE;

export function createShotStyleLock() {
  return {
    presetId: PIXEL_VERSE_VISUAL_STYLE.presetId,
    inheritGlobal: true as const,
    allowOverride: false as const
  };
}
