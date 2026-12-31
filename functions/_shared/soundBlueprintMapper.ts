export const VALID_MOODS = new Set([
  "airy", "heavy", "metallic", "bright", "dark", "punchy", "soft",
  "warm", "glitchy", "organic", "cinematic", "cartoony", "retro"
]);

export const VALID_GOOD_FOR = new Set([
  "transition", "reveal", "build_up", "impact_on_beat", "notification",
  "ui_click", "footsteps", "background_bed", "intro", "outro"
]);

export const VALID_VFX_PRESETS = new Set([
  "vfx_film_grain", "vfx_vignette_dark", "vfx_red_pulse",
  "vfx_amber_glow", "none"
]);

export const SFX_CATALOG = {
  soft_whoosh: "Whoosh", short_whoosh: "Short Whoosh", impact_hit: "Impact Hit",
  soft_click: "Click", pop: "Pop", footsteps: "Footsteps", rain: "Rain",
  wind: "Wind", thunder: "Thunder", birds: "Birds", crowd_ambience: "Crowd Ambience",
  room_tone: "Room Tone", water_splash: "Water Splash", paper_rustle: "Paper Rustle",
  heartbeat: "Heartbeat", riser: "Riser", reverse_cymbal: "Reverse Cymbal",
  keyboard_typing: "Keyboard Typing", mouse_click: "Mouse Click", door_open: "Door Opening",
  door_close: "Door Closing", breathing: "Breathing", fabric_rustle: "Fabric Movement",
  machine_hum: "Machine Hum", phone_vibration: "Phone Vibration", pen_writing: "Pen Writing",
  camera_shutter: "Camera Shutter", glass_clink: "Glass Clink",
  vehicle_passby: "Vehicle Passing", engine_idle: "Engine Idle", car_horn: "Car Horn",
  traffic_ambience: "Traffic Ambience", crowd_cheer: "Crowd Cheering", applause: "Applause",
  dog_bark: "Dog Bark", animal_sounds: "Animal Sounds", fire_crackle: "Fire Crackling",
  ocean_waves: "Ocean Waves", water_drip: "Water Dripping", liquid_pour: "Liquid Pouring",
  metal_clank: "Metal Clank", glass_break: "Glass Breaking", object_fall: "Object Falling",
  door_slam: "Door Slam", door_knock: "Door Knock", zipper: "Zipper",
  paper_flip: "Paper Flipping", page_turn: "Page Turning", typing_keyboard: "Keyboard Typing",
  phone_ring: "Phone Ringing", notification: "Notification", laughter: "Laughter",
  gasp: "Gasp", cough: "Cough", scream: "Scream", running_footsteps: "Running Footsteps",
  walking_footsteps: "Walking Footsteps", machine_start: "Machine Starting", machine_stop: "Machine Stopping",
  wind_gust: "Wind Gust", heavy_rain: "Heavy Rain", soft_rain: "Soft Rain", waves_crash: "Waves Crashing"
} as const;

export const BGM_CATALOG = {
  cinematic_ambient: "Cinematic Ambient", inspirational_piano: "Inspirational Piano",
  orchestral_cinematic: "Orchestral Cinematic", suspense_drone: "Suspense Drone",
  tension_pulse: "Tension Pulse", lo_fi: "Lo-fi", acoustic_guitar: "Acoustic Guitar",
  corporate_ambient: "Corporate Ambient", electronic_beat: "Electronic Beat",
  upbeat_pop: "Upbeat Pop", documentary_ambient: "Documentary Ambient",
  nature_ambient: "Nature Ambient", minimal_piano: "Minimal Piano"
} as const;

export const VFX_CATALOG = {
  film_grain: "Film Grain", vignette: "Vignette", red_pulse: "Red Pulse",
  amber_glow: "Amber Glow", light_leak: "Light Leak", lens_flare: "Lens Flare",
  glow: "Glow", motion_blur: "Motion Blur", gaussian_blur: "Blur", glitch: "Glitch",
  chromatic_aberration: "Chromatic Aberration", dust_particles: "Dust / Particles",
  smoke_overlay: "Smoke Overlay", color_grade_warm: "Warm Color Grade",
  color_grade_cool: "Cool Color Grade", fade_in: "Fade In", fade_out: "Fade Out"
} as const;

export type Phase4ShotTiming = {
  shotId: string;
  sceneId: number;
  startSec: number;
  endSec: number;
  durationSec: number;
  composition?: string;
  lighting?: string;
  cameraMovement?: string;
  imagePrompt?: string;
  videoPrompt?: string;
  phase5Guidance?: { soundEvents?: Array<{ event: string; role?: string; priority?: string; intensity?: string; character?: string; timingHint?: string }>; soundAtmosphere?: string; musicDirection?: string; vfxDirection?: string; avoidSounds?: string[] };
};

type SoundzaType = "music" | "sound_effect" | "ambience";
type SoundzaQuery = {
  q: string;
  type: SoundzaType;
  mood: string;
  good_for?: string;
  loop_seamless?: boolean;
  fit_seconds: number;
};

type LegacyCue = {
  effectId: string;
  name: string;
  assetRequired: true;
  assetStatus: "asset_required";
  sceneId: number | null;
  shotId: string | null;
  startSec: number;
  endSec: number;
  durationSec: number;
  volume: number;
  intensity: number;
  reason: string;
  soundzaQuery?: SoundzaQuery;
  swellVolume?: number;
  preset?: string;
  cueId?: string;
  role?: string;
  timingReason?: string;
};

export type HybridBlueprint = {
  schema: string;
  schemaVersion: "2.0-hybrid";
  projectId: string;
  summary: string;
  timelineEndSec: number;
  bgmGlobal: {
    id: "bgm_global_main";
    effectId: string;
    label: string;
    baseVolume: number;
    swellVolume: number;
    soundzaQuery: SoundzaQuery & { type: "music"; loop_seamless: true };
    musicDirection?: string;
    emotionalArc?: Array<{ sceneId: number; emotion: string; intensity: number; direction: string }>;
  };
  shotTimeline: Array<{
    shotId: string;
    sceneId: number;
    startSec: number;
    endSec: number;
    visualOverlay: { preset: string; intensity: number };
    visualContext?: { composition: string; lighting: string; cameraMovement: string; imagePrompt: string; videoPrompt: string };
    phase5Guidance?: Phase4ShotTiming["phase5Guidance"];
    sfxCues: Array<{
      cueId: string;
      effectId: string;
      role: "transition" | "foley" | "ambient" | "accent" | "texture";
      triggerAtSec: number;
      durationSec: number;
      volume: number;
      timingReason: string;
      soundzaQuery: SoundzaQuery;
      aiFallbackPrompt?: string;
    }>;
  }>;
  bgm: LegacyCue[];
  sfx: LegacyCue[];
  visualEffects: LegacyCue[];
  reviewNotes: string[];
  catalogNotice: string;
  validation: {
    inputScenes: number;
    inputShots: number;
    acceptedCueCount: number;
    rejectedUnknownEffectNames: true;
    timingSource: "phase4_storyboard_plus_actual_vo";
  };
};

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function finite(value: unknown, fallback: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

function round2(value: number): number {
  return Number(value.toFixed(2));
}

function cleanText(value: unknown, fallback: string, max = 120): string {
  return typeof value === "string" && value.trim()
    ? value.trim().replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max)
    : fallback;
}

function allowed<T extends string>(value: unknown, values: Set<T>, fallback: T): T {
  return typeof value === "string" && values.has(value as T) ? value as T : fallback;
}

function normalizeSoundzaQuery(
  raw: unknown,
  defaults: { q: string; type: SoundzaType; mood: string; goodFor?: string; fitSeconds: number; loop?: boolean }
): SoundzaQuery {
  const source = isRecord(raw) ? raw : {};
  const mood = allowed(source.mood, VALID_MOODS, defaults.mood);
  const type: SoundzaType = source.type === "ambience" || source.type === "sound_effect"
    ? source.type
    : defaults.type;
  const query: SoundzaQuery = {
    q: cleanText(source.q, defaults.q, 60),
    type,
    mood,
    fit_seconds: round2(clamp(finite(source.fit_seconds, defaults.fitSeconds), 0.1, 3600))
  };
  if (type !== "music") {
    query.good_for = allowed(source.good_for, VALID_GOOD_FOR, (defaults.goodFor || "transition") as string);
  } else {
    query.loop_seamless = source.loop_seamless === false ? false : defaults.loop !== false;
  }
  return query;
}

function getRawBgm(raw: Record<string, any>): Record<string, any> {
  if (isRecord(raw.bgmGlobal)) return raw.bgmGlobal;
  if (Array.isArray(raw.bgm)) return isRecord(raw.bgm[0]) ? raw.bgm[0] : {};
  return isRecord(raw.bgm) ? raw.bgm : {};
}

function getShotEvents(raw: Record<string, any>): any[] {
  if (raw.shotTimeline !== undefined && !Array.isArray(raw.shotTimeline)) {
    throw new Error("Gemma mengirim shotTimeline yang bukan array.");
  }
  if (raw.timelineEvents !== undefined && !Array.isArray(raw.timelineEvents)) {
    throw new Error("Gemma mengirim timelineEvents yang bukan array.");
  }
  return Array.isArray(raw.shotTimeline) ? raw.shotTimeline
    : Array.isArray(raw.timelineEvents) ? raw.timelineEvents : [];
}

function getCueArray(event: Record<string, any>): any[] {
  const value = event.sfxCues !== undefined ? event.sfxCues : event.sfx;
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("sfxCues pada salah satu shot bukan array.");
  return value;
}

const PRESET_TO_EFFECT: Record<string, string> = {
  vfx_film_grain: "film_grain",
  vfx_vignette_dark: "vignette",
  vfx_red_pulse: "red_pulse",
  vfx_amber_glow: "amber_glow"
};

export function mapHybridToLegacyArrays(input: {
  bgmGlobal: HybridBlueprint["bgmGlobal"];
  shotTimeline: HybridBlueprint["shotTimeline"];
}): Pick<HybridBlueprint, "bgm" | "sfx" | "visualEffects"> {
  const { bgmGlobal, shotTimeline } = input;
  const totalEnd = shotTimeline.reduce((max, shot) => Math.max(max, shot.endSec), 0);
  const bgm = [{
    effectId: bgmGlobal.effectId,
    name: BGM_CATALOG[bgmGlobal.effectId as keyof typeof BGM_CATALOG],
    assetRequired: true as const,
    assetStatus: "asset_required" as const,
    sceneId: null,
    shotId: null,
    startSec: 0,
    endSec: totalEnd,
    durationSec: totalEnd,
    volume: bgmGlobal.baseVolume,
    intensity: bgmGlobal.baseVolume,
    swellVolume: bgmGlobal.swellVolume,
    soundzaQuery: bgmGlobal.soundzaQuery,
    reason: "BGM global untuk keseluruhan video."
  }];

  const sfx: LegacyCue[] = shotTimeline.flatMap(shot => shot.sfxCues.map(cue => ({
    effectId: cue.effectId,
    name: SFX_CATALOG[cue.effectId as keyof typeof SFX_CATALOG],
    assetRequired: true as const,
    assetStatus: "asset_required" as const,
    sceneId: shot.sceneId,
    shotId: shot.shotId,
    startSec: cue.triggerAtSec,
    endSec: round2(Math.min(shot.endSec, cue.triggerAtSec + cue.durationSec)),
    durationSec: round2(Math.min(cue.durationSec, shot.endSec - cue.triggerAtSec)),
    volume: cue.volume,
    intensity: cue.volume,
    soundzaQuery: cue.soundzaQuery,
    cueId: cue.cueId,
    role: cue.role,
    reason: cue.aiFallbackPrompt || cue.timingReason || cue.soundzaQuery.q,
    timingReason: cue.timingReason
  })));

  const visualEffects: LegacyCue[] = shotTimeline.flatMap(shot => {
    if (shot.visualOverlay.preset === "none") return [];
    const effectId = PRESET_TO_EFFECT[shot.visualOverlay.preset];
    if (!effectId || !Object.prototype.hasOwnProperty.call(VFX_CATALOG, effectId)) return [];
    return [{
      effectId,
      name: VFX_CATALOG[effectId as keyof typeof VFX_CATALOG],
      assetRequired: true as const,
      assetStatus: "asset_required" as const,
      sceneId: shot.sceneId,
      shotId: shot.shotId,
      startSec: shot.startSec,
      endSec: shot.endSec,
      durationSec: round2(shot.endSec - shot.startSec),
      volume: 1,
      intensity: shot.visualOverlay.intensity,
      preset: shot.visualOverlay.preset,
      reason: "Overlay visual pada " + shot.shotId
    }];
  });

  return { bgm, sfx, visualEffects };
}

export function buildHybridBlueprintFromGemma(params: {
  projectId: string;
  rawGemmaJson: unknown;
  phase4Shots: Phase4ShotTiming[];
  totalDurationSec: number;
  inputScenes: number;
}): HybridBlueprint {
  const { projectId, rawGemmaJson, phase4Shots, totalDurationSec, inputScenes } = params;
  if (!isRecord(rawGemmaJson)) throw new Error("Respons Gemma bukan objek JSON.");
  if (!Array.isArray(phase4Shots) || phase4Shots.length === 0) throw new Error("Storyboard Fase 4 tidak memiliki shot valid.");
  if (!Number.isFinite(totalDurationSec) || totalDurationSec <= 0) throw new Error("Durasi total timeline tidak valid.");

  const shotIds = new Set<string>();
  for (const shot of phase4Shots) {
    if (!shot || typeof shot.shotId !== "string" || !shot.shotId.trim() ||
        !Number.isInteger(shot.sceneId) || !Number.isFinite(shot.startSec) ||
        !Number.isFinite(shot.endSec) || !Number.isFinite(shot.durationSec) ||
        shot.startSec < 0 || shot.endSec <= shot.startSec ||
        Math.abs((shot.endSec - shot.startSec) - shot.durationSec) > 0.02) {
      throw new Error("Data timing storyboard Fase 4 tidak valid.");
    }
    if (shotIds.has(shot.shotId)) throw new Error("Storyboard Fase 4 memiliki shotId duplikat: " + shot.shotId);
    shotIds.add(shot.shotId);
  }

  const bgmRaw = getRawBgm(rawGemmaJson);
  const bgmEffectId = typeof bgmRaw.effectId === "string" && Object.prototype.hasOwnProperty.call(BGM_CATALOG, bgmRaw.effectId)
    ? bgmRaw.effectId
    : "cinematic_ambient";
  const bgmMood = allowed(bgmRaw?.soundzaQuery?.mood, VALID_MOODS, "cinematic");
  const normalizedBgmQuery = normalizeSoundzaQuery(bgmRaw.soundzaQuery, {
    q: "cinematic ambient underscore",
    type: "music",
    mood: bgmMood,
    fitSeconds: totalDurationSec,
    loop: true
  });
  const bgmGlobal: HybridBlueprint["bgmGlobal"] = {
    id: "bgm_global_main",
    effectId: bgmEffectId,
    label: cleanText(bgmRaw.label, BGM_CATALOG[bgmEffectId as keyof typeof BGM_CATALOG], 100),
    baseVolume: round2(clamp(finite(bgmRaw.baseVolume ?? bgmRaw.volume, 0.15), 0.08, 0.25)),
    swellVolume: round2(clamp(finite(bgmRaw.swellVolume, 0.4), 0.25, 0.55)),
    musicDirection: cleanText(bgmRaw.musicDirection, "Ikuti perkembangan emosi cerita tanpa menutupi VO.", 300),
    emotionalArc: [...new Set(phase4Shots.map(shot => shot.sceneId))].sort((a, b) => a - b).map(sceneId => {
      const item = (Array.isArray(bgmRaw.emotionalArc) ? bgmRaw.emotionalArc : []).find((candidate: any) => Number(candidate?.sceneId) === sceneId);
      return {
        sceneId,
        emotion: cleanText(item?.emotion, "neutral", 80),
        intensity: Math.round(clamp(finite(item?.intensity, 5), 1, 10)),
        direction: cleanText(item?.direction, "Maintain a restrained cinematic bed beneath the narration.", 200)
      };
    }),
    soundzaQuery: {
      ...normalizedBgmQuery,
      type: "music",
      loop_seamless: true,
      fit_seconds: round2(clamp(totalDurationSec, 0.1, 3600))
    }
  };

  const sourceEvents = getShotEvents(rawGemmaJson);
  const eventByShot = new Map<string, Record<string, any>>();
  for (const rawEvent of sourceEvents) {
    if (!isRecord(rawEvent)) throw new Error("shotTimeline memuat event dengan struktur tidak valid.");
    const shotId = String(rawEvent.shotId || "");
    if (!shotId || !shotIds.has(shotId)) throw new Error("Gemma merujuk shotId yang tidak ada pada storyboard: " + (shotId || "(kosong)"));
    if (eventByShot.has(shotId)) throw new Error("Gemma mengirim shotId duplikat: " + shotId);
    eventByShot.set(shotId, rawEvent);
  }

  const legacySfxByShot = new Map<string, any[]>();
  if (Array.isArray(rawGemmaJson.sfx)) {
    for (const cue of rawGemmaJson.sfx) {
      if (!isRecord(cue) || !cue.shotId) continue;
      const key = String(cue.shotId);
      const list = legacySfxByShot.get(key) || [];
      list.push(cue);
      legacySfxByShot.set(key, list);
    }
  } else if (rawGemmaJson.sfx !== undefined && !Array.isArray(rawGemmaJson.sfx)) {
    throw new Error("Field sfx pada format lama bukan array.");
  }

  const usedCueIds = new Set<string>();
  const shotTimeline: HybridBlueprint["shotTimeline"] = phase4Shots.map((shot, shotIndex) => {
    const event = eventByShot.get(shot.shotId) || {};
    const rawCues = getCueArray(event);
    const cues = rawCues.length ? rawCues : (legacySfxByShot.get(shot.shotId) || []);
    const sfxCues = cues.slice(0, 8).flatMap((rawCue: unknown, index: number) => {
      if (!isRecord(rawCue)) return [];
      const effectId = String(rawCue.effectId || "");
      if (!Object.prototype.hasOwnProperty.call(SFX_CATALOG, effectId)) return [];
      const remaining = shot.endSec - shot.startSec;
      if (remaining < 0.1) return [];
      const role = ["transition", "foley", "ambient", "accent", "texture"].includes(rawCue.role)
        ? rawCue.role as "transition" | "foley" | "ambient" | "accent" | "texture"
        : "foley";
      if (role === "transition" && shotIndex >= phase4Shots.length - 1) return [];
      const rawTrigger = finite(rawCue.triggerAtSec ?? rawCue.startSec, shot.startSec);
      const trigger = role === "ambient"
        ? shot.startSec
        : role === "transition"
          ? clamp(shot.endSec - 0.25, shot.startSec, shot.endSec - 0.1)
          : clamp(rawTrigger, shot.startSec, shot.endSec - 0.1);
      const rawDuration = finite(rawCue.durationSec, 0.8);
      const duration = role === "ambient"
        ? remaining
        : role === "foley" || role === "accent"
          ? clamp(rawDuration, Math.min(0.3, shot.endSec - trigger), Math.min(1.5, shot.endSec - trigger))
          : clamp(rawDuration, 0.1, Math.min(12, shot.endSec - trigger));
      let cueId = cleanText(rawCue.cueId, "sfx_" + shot.shotId + "_" + (index + 1), 100);
      if (usedCueIds.has(cueId)) cueId = "sfx_" + shot.shotId + "_" + (index + 1);
      if (usedCueIds.has(cueId)) return [];
      usedCueIds.add(cueId);
      const queryType: SoundzaType = role === "ambient" ? "ambience" : "sound_effect";
      const mood = allowed(rawCue.soundzaQuery?.mood, VALID_MOODS, "cinematic");
      const goodFor = allowed(rawCue.soundzaQuery?.good_for, VALID_GOOD_FOR, role === "ambient" ? "background_bed" : role === "transition" ? "transition" : "impact_on_beat");
      const query = normalizeSoundzaQuery(rawCue.soundzaQuery, {
        q: "soft air whoosh",
        type: queryType,
        mood,
        goodFor,
        fitSeconds: duration
      });
      query.fit_seconds = round2(clamp(duration, 0.1, 3600));
      return [{
        cueId,
        effectId,
        role,
        triggerAtSec: round2(trigger),
        durationSec: round2(duration),
        volume: round2(role === "ambient" ? clamp(finite(rawCue.volume, 0.2), 0.15, 0.25) : role === "foley" || role === "accent" ? clamp(finite(rawCue.volume, 0.5), 0.4, 0.6) : clamp(finite(rawCue.volume, 0.35), 0.15, 0.8)),
        timingReason: role === "ambient" ? "Ambience dimulai bersama shot dan mengisi suasana sepanjang shot." : role === "transition" ? "Pre-roll 0,25 detik sebelum cut di akhir shot." : cleanText(rawCue.timingReason, "Waktu aksi divalidasi dalam batas shot; periksa sumber timestamp pada naskah atau visual.", 200) + (Math.abs(rawTrigger - trigger) > 0.02 ? " Backend menggeser cue ke batas shot terdekat." : ""),
        soundzaQuery: query,
        ...(rawCue.aiFallbackPrompt ? { aiFallbackPrompt: cleanText(rawCue.aiFallbackPrompt, "", 80) } : {})
      }];
    });

    const overlayRaw = isRecord(event.visualOverlay) ? event.visualOverlay : {};
    const rawPreset = typeof event.visualOverlay === "string" ? event.visualOverlay : overlayRaw.preset;
    const preset = allowed(rawPreset, VALID_VFX_PRESETS, "none");
    const intensity = round2(clamp(finite(overlayRaw.intensity ?? event.intensity, 0.35), 0, 1));

    return {
      shotId: shot.shotId,
      sceneId: shot.sceneId,
      startSec: round2(shot.startSec),
      endSec: round2(shot.endSec),
      visualOverlay: { preset, intensity },
      visualContext: { composition: shot.composition || "", lighting: shot.lighting || "", cameraMovement: shot.cameraMovement || "", imagePrompt: shot.imagePrompt || "", videoPrompt: shot.videoPrompt || "" },
      phase5Guidance: shot.phase5Guidance,
      sfxCues
    };
  });

  const legacy = mapHybridToLegacyArrays({ bgmGlobal, shotTimeline });
  const rawNotes = Array.isArray(rawGemmaJson.reviewNotes) ? rawGemmaJson.reviewNotes : [];
  const reviewNotes = rawNotes.filter((value: unknown) => typeof value === "string")
    .slice(0, 8).map((value: string) => cleanText(value, "", 240));
  const summary = cleanText(rawGemmaJson.summary, "Blueprint Hybrid Fase 5 tervalidasi.", 600);

  return {
    schema: "share-apa-aja.phase5-sound-visual",
    schemaVersion: "2.0-hybrid",
    projectId: cleanText(projectId, "", 100),
    summary,
    timelineEndSec: round2(totalDurationSec),
    bgmGlobal,
    shotTimeline,
    ...legacy,
    reviewNotes,
    catalogNotice: "Array bgm, sfx, dan visualEffects adalah turunan read-only dari bgmGlobal dan shotTimeline. Aset master belum diunduh atau diikat otomatis.",
    validation: {
      inputScenes,
      inputShots: phase4Shots.length,
      acceptedCueCount: legacy.bgm.length + legacy.sfx.length + legacy.visualEffects.length,
      rejectedUnknownEffectNames: true,
      timingSource: "phase4_storyboard_plus_actual_vo"
    }
  };
}
