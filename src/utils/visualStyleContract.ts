export const ANIMATION_READY_VISUAL_STYLE = {
  schemaVersion: "2.0.0",
  presetId: "animation-ready-cinematic-2d",
  name: "Animation-Ready Cinematic 2D",
  format: "Modern 2D Character Illustration · Cinematic Motion",
  renderStyle: "clean-cel-shaded-2d",
  palette: {
    primary: "#ff4fa3",
    secondary: "#211238",
    dark: "#171020",
    nearBlack: "#171020",
    highlight: "#ffffff",
    dangerAccent: "#ff6b4a",
    warmAccent: "#ffbf69"
  },
  outline: "clean, consistent, medium-weight outlines with readable silhouette edges",
  shading: "clean layered 2D cel-shading with a small number of readable shadow shapes",
  texture: "subtle comic halftone only as a restrained accent; preserve crisp edges",
  highlights: "cinematic motivated highlights, controlled and non-photorealistic",
  composition: "animation-first framing; preserve full head, shoulders, hands and relevant objects when action requires them; avoid unnecessary face close-ups",
  characterDesign: "clear anatomy and silhouette; symmetrical readable eyes; grouped hair shapes; distinct limbs and joints; avoid tangles and excessive micro-detail around moving parts",
  motion: "subtle cinematic camera by default; parallax only with separable depth; puppet motion only on validated limbs; facial motion disabled unless independently validated",
  continuity: "preserve character identity, face geometry, clothing, object shape, scene geography, palette and illustration treatment across shots",
  constraints: [
    "animation-ready 2D illustrated character design",
    "clean cel-shading and consistent readable outlines",
    "clear separation of head, torso, arms, hands and legs when visible",
    "eyes must remain symmetrical, legible and unobstructed when visible",
    "hair must use grouped readable shapes rather than many thin strands",
    "no photorealism",
    "no 3D render aesthetic",
    "no watercolor",
    "no excessive halftone, distressed ink or pixel noise",
    "no unnecessary face close-ups",
    "no text, captions, logos or watermarks inside generated images"
  ],
  narrativeOverrides: {
    danger: "retain magenta and deep-purple identity with restrained red/amber warning accents and readable cel-shaded shadows",
    factualExplainer: "keep diagrams, anatomy and mechanisms legible, accurate and structurally clear"
  },
  motionDefaults: {
    imageGeneration: "animation-first",
    camera: "subtle-cinematic",
    facialMotion: "disabled-until-validated",
    fallback: "camera-only",
    preserveComposition: true,
    preserveSharpness: true
  }
} as const;

// Backward-compatible export for older project readers.
export const PIXEL_VERSE_VISUAL_STYLE = ANIMATION_READY_VISUAL_STYLE;
export type PixelVerseVisualStyle = typeof ANIMATION_READY_VISUAL_STYLE;

export function createShotStyleLock() {
  return {
    presetId: ANIMATION_READY_VISUAL_STYLE.presetId,
    schemaVersion: ANIMATION_READY_VISUAL_STYLE.schemaVersion,
    inheritGlobal: true as const,
    allowOverride: false as const
  };
}

export function createShotMotionProfile() {
  return {
    camera: "subtle-cinematic" as const,
    parallax: "conditional" as const,
    subjectMotion: "subtle" as const,
    puppetMotion: "only_if_validated" as const,
    facialMotion: "disabled_until_validated" as const,
    eyeAnimation: "disabled_by_default" as const,
    fallback: "camera-only" as const,
    preserveComposition: true as const,
    preserveSharpness: true as const
  };
}
