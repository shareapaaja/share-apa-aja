export interface LibraryAssetItem {
  id: string;
  category: "sfx" | "bgm" | "vfx";
  slug: string;
  title: string;
  tags: string[];
  duration_ms: number;
  default_gain: number;
}

export interface SceneScriptInput {
  sceneId: number;
  narrationText: string;
  visualPrompt?: string;
  mood?: string;
  voDurationMs: number;
  sfxRoles?: string[];
}

export interface MatchedSfxAsset {
  asset: LibraryAssetItem;
  score: number;
  matchedTags: string[];
  offsetMs: number;
  volume: number;
}

export interface SceneAssetMatch {
  sceneId: number;
  vfx: { asset: LibraryAssetItem; score: number; matchedTags: string[] } | null;
  sfxList: MatchedSfxAsset[];
}

export interface ProductionAssetMatch {
  bgm: { asset: LibraryAssetItem; score: number; matchedTags: string[] } | null;
  scenes: SceneAssetMatch[];
}

const KEYWORD_TO_TAGS: Record<string, string[]> = {
  // Aksi dan transisi
  muncul: ["pop", "appear", "soft"],
  hadir: ["pop", "appear", "soft"],
  tiba: ["impact", "boom", "dramatic"],
  "tiba-tiba": ["impact", "surprise", "dramatic"],
  jatuh: ["impact", "thud", "fall"],
  melangkah: ["footsteps", "step", "movement"],
  berjalan: ["footsteps", "step", "movement"],
  berlari: ["running", "footsteps", "fast"],
  berubah: ["whoosh", "transition", "swoosh"],
  bergeser: ["whoosh", "swipe", "transition"],
  berpindah: ["whoosh", "transition", "swoosh"],
  cepat: ["whoosh", "fast", "swipe"],
  perlahan: ["slow", "soft", "ambient"],
  ide: ["ding", "bell", "sparkle"],
  sadar: ["ding", "bell", "realization"],
  berhasil: ["success", "chime", "positive"],
  menang: ["success", "cheer", "positive"],
  gagal: ["error", "low", "thud"],
  rusak: ["crack", "glitch", "impact"],
  ketik: ["typing", "keyboard", "click"],
  menulis: ["writing", "paper", "pen"],
  waktu: ["clock", "ticking", "tense"],
  detik: ["clock", "ticking", "time"],
  pintu: ["door", "creak", "open"],
  membuka: ["whoosh", "open", "creak"],
  menutup: ["close", "thud", "door"],
  // VFX / visual
  cahaya: ["light-leak", "flare", "glow"],
  terang: ["glow", "light", "flare"],
  harapan: ["light-leak", "warm", "particles"],
  debu: ["dust", "floating", "cinematic"],
  kenangan: ["film-grain", "vintage", "dust"],
  hujan: ["rain", "drop", "overlay"],
  api: ["ember", "sparks", "fire"],
  asap: ["smoke", "fog", "haze"],
  fokus: ["vignette", "zoom-pulse", "blur"],
  kabur: ["blur", "soft-focus", "vignette"],
  rusaklayar: ["glitch", "static", "distortion"],
  // Mood / BGM
  inspiratif: ["inspiring", "warm", "piano", "uplifting"],
  inspirasi: ["inspiring", "warm", "piano", "uplifting"],
  motivasi: ["inspiring", "epic", "uplifting"],
  semangat: ["upbeat", "energetic", "uplifting"],
  tegang: ["tense", "suspense", "dark", "pulse"],
  takut: ["suspense", "dark", "drone", "tension"],
  misteri: ["mystery", "suspense", "dark", "drone"],
  sedih: ["sad", "emotional", "slow", "piano"],
  kehilangan: ["sad", "emotional", "slow", "ambient"],
  santai: ["calm", "lofi", "ambient", "soft"],
  tenang: ["calm", "ambient", "soft", "piano"],
  energik: ["upbeat", "energetic", "modern", "beat"],
  bahagia: ["happy", "positive", "upbeat", "bright"],
  marah: ["anger", "intense", "dark", "impact"],
  kagum: ["wonder", "cinematic", "sparkle", "uplifting"],
};

const STOP_WORDS = new Set([
  "yang", "dan", "atau", "dari", "dengan", "untuk", "pada", "dalam", "ini",
  "itu", "adalah", "akan", "jadi", "karena", "ketika", "saat", "sebuah",
  "the", "and", "for", "with", "from", "into", "this", "that", "when",
  "then", "than", "your", "you", "are", "was", "were", "has", "have",
]);

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string): string[] {
  return normalize(text).split(" ").filter(word => word.length > 2 && !STOP_WORDS.has(word));
}

function addWeight(weights: Map<string, number>, tag: string, amount: number) {
  const normalized = normalize(tag);
  if (!normalized) return;
  weights.set(normalized, (weights.get(normalized) || 0) + amount);
}

function expandTokensToTags(tokens: string[]): Map<string, number> {
  const weights = new Map<string, number>();
  tokens.forEach(token => {
    addWeight(weights, token, 2);
    (KEYWORD_TO_TAGS[token] || []).forEach(tag => addWeight(weights, tag, 1.5));
  });
  return weights;
}

function scoreAsset(asset: LibraryAssetItem, weights: Map<string, number>) {
  const matchedTags = new Set<string>();
  let score = 0;
  for (const rawTag of asset.tags || []) {
    const tag = normalize(rawTag);
    if (!tag) continue;
    const exact = weights.get(tag) || 0;
    const tagTokens = tag.split(" ");
    const partial = tagTokens.reduce((sum, token) => sum + (weights.get(token) || 0) * 0.35, 0);
    const contribution = exact + partial;
    if (contribution > 0) {
      score += contribution;
      matchedTags.add(tag);
    }
  }
  const titleTokens = tokenize(asset.title);
  for (const token of titleTokens) score += (weights.get(token) || 0) * 0.25;
  const slugTokens = tokenize(asset.slug);
  for (const token of slugTokens) score += (weights.get(token) || 0) * 0.2;
  return { asset, score, matchedTags: [...matchedTags] };
}

function estimateSfxOffsetMs(
  narrationText: string,
  matchedTags: string[],
  voDurationMs: number,
  sfxDurationMs: number
): number {
  const words = normalize(narrationText).split(" ").filter(Boolean);
  if (words.length <= 1 || voDurationMs <= 0) return 0;
  const normalizedMatched = new Set(matchedTags.map(normalize));
  let triggerIndex = -1;

  for (let index = 0; index < words.length; index += 1) {
    const token = words[index];
    const expansions = [token, ...(KEYWORD_TO_TAGS[token] || []).map(normalize)];
    if (expansions.some(item => normalizedMatched.has(item))) {
      triggerIndex = index;
      break;
    }
  }

  if (triggerIndex < 0) return 0;
  const ratio = (triggerIndex + 0.5) / words.length;
  const maxOffset = Math.max(0, voDurationMs - Math.max(0, sfxDurationMs || 0));
  return Math.min(maxOffset, Math.max(0, Math.round(ratio * voDurationMs)));
}

function assetSearchText(asset: LibraryAssetItem): string {
  return normalize([asset.title, asset.slug, ...(asset.tags || [])].join(" "));
}

function isAmbientAsset(asset: LibraryAssetItem): boolean {
  return /\\b(ambient|ambience|atmosphere|room tone|background bed|crowd|traffic|rain|wind|forest|birds|ocean|waves|drone|machine hum)\\b/.test(assetSearchText(asset));
}

function isTransitionAsset(asset: LibraryAssetItem): boolean {
  return /\\b(whoosh|swoosh|riser|sweep|swipe|transition)\\b/.test(assetSearchText(asset));
}

function isRoleCompatible(asset: LibraryAssetItem, role: string): boolean {
  const normalizedRole = normalize(role);
  if (["ambient", "ambience", "room tone", "background bed"].includes(normalizedRole)) return isAmbientAsset(asset);
  if (normalizedRole === "transition") return isTransitionAsset(asset);
  // Never put a bed/ambience into a one-shot click, impact, accent, or foley slot.
  if (isAmbientAsset(asset) || isTransitionAsset(asset)) return false;
  const text = assetSearchText(asset);
  if (/click|button|switch|tap|ui/.test(normalizedRole)) return /\\b(click|button|switch|tap|mouse|keyboard|interface|ui)\\b/.test(text);
  if (/impact|hit|boom/.test(normalizedRole)) return /\\b(impact|hit|boom|thud|slam|crash)\\b/.test(text);
  return true;
}

function rankPool(pool: LibraryAssetItem[], weights: Map<string, number>) {
  return pool
    .map(asset => scoreAsset(asset, weights))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || a.asset.title.localeCompare(b.asset.title));
}

export function autoMatchProductionAssets(
  scenes: SceneScriptInput[],
  library: LibraryAssetItem[]
): ProductionAssetMatch {
  const sfxPool = library.filter(asset => asset.category === "sfx");
  const vfxPool = library.filter(asset => asset.category === "vfx");
  const bgmPool = library.filter(asset => asset.category === "bgm");

  const fullScript = scenes.map(scene => [
    scene.mood || "",
    scene.narrationText,
    scene.visualPrompt || "",
  ].join(" ")).join(" ");
  const globalWeights = expandTokensToTags(tokenize(fullScript));
  const rankedBgm = rankPool(bgmPool, globalWeights);
  const bgm = rankedBgm[0] || null;

  const usedAccentAssetIds = new Set<string>();
  const sceneMatches = scenes.map(scene => {
    const weights = expandTokensToTags(tokenize(
      [scene.narrationText, scene.visualPrompt || "", scene.mood || ""].join(" ")
    ));
    const rankedVfx = rankPool(vfxPool, weights);
    const rankedSfx = rankPool(sfxPool, weights).filter(item => item.score >= 1.5);
    const selectedSfx: MatchedSfxAsset[] = [];
    const targetCount = scene.sfxRoles?.length ?? 2;

    for (let index = 0; index < targetCount; index += 1) {
      const role = (scene.sfxRoles?.[index] || "accent").toLowerCase();
      const reusableAtmosphere = ["ambient", "ambience", "room_tone", "background_bed"].includes(role);
      const roleRankedSfx = rankedSfx.filter(item => isRoleCompatible(item.asset, role));
      const unusedAccent = roleRankedSfx.find(item => !usedAccentAssetIds.has(item.asset.id));
      const candidate = reusableAtmosphere ? roleRankedSfx[0] : unusedAccent;
      if (!candidate) break;

      const matchedTags = candidate.matchedTags;
      selectedSfx.push({
        ...candidate,
        matchedTags,
        offsetMs: estimateSfxOffsetMs(
          scene.narrationText,
          matchedTags,
          scene.voDurationMs,
          candidate.asset.duration_ms
        ),
        volume: Math.max(0, Math.min(1, candidate.asset.default_gain ?? 0.8)),
      });
      if (!reusableAtmosphere) usedAccentAssetIds.add(candidate.asset.id);
    }

    return {
      sceneId: scene.sceneId,
      vfx: rankedVfx[0] || null,
      sfxList: selectedSfx,
    };
  });

  return { bgm, scenes: sceneMatches };
}
