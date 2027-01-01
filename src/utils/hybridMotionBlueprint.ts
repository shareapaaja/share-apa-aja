import type { FaceMotionAction } from "./faceMotion";

export type SubjectMotion = "breathing" | "running" | "falling" | "impact" | "float";
export type ComicFx = "impact" | "speed" | "reveal" | "none";
export type MotionModuleId =
  | "cinematic_camera"
  | "parallax"
  | "subject_layer"
  | "face_motion"
  | "puppet_object"
  | "comic_fx"
  | "explainer"
  | "hand_drawn"
  | "kinetic_type"
  | "transition";
export type MotionModuleStage = "current" | "conditional" | "planned";

export type HybridMotionModule = {
  id: MotionModuleId;
  stage: MotionModuleStage;
  reason: string;
};

export type HybridMotionPlan = {
  schemaVersion: "1.0-hybrid-motion";
  stylePreset: "pixel-verse-hybrid";
  intensity: "cinematic";
  label: string;
  description: string;
  durationSec: number;
  subjectMotion: SubjectMotion;
  eyeAction: FaceMotionAction;
  comicFx: ComicFx;
  camera: {
    zoomFrom: number;
    zoomTo: number;
    xFrom: number;
    xTo: number;
    yFrom: number;
    yTo: number;
    easing: "cinematic-smoothstep";
  };
  modules: HybridMotionModule[];
};

type MotionInput = {
  narration: string;
  imagePrompt: string;
  videoPrompt: string;
  durationSec: number;
};

function moduleEntry(id: MotionModuleId, stage: MotionModuleStage, reason: string): HybridMotionModule {
  return { id, stage, reason };
}

/**
 * Converts story/visual context into a reusable, versioned motion blueprint.
 * "planned" modules are declared for the next engine stages; they are not
 * rendered by the current browser compositor yet.
 */
export function buildHybridMotionPlan(input: MotionInput): HybridMotionPlan {
  const text = (input.narration + " " + input.imagePrompt + " " + input.videoPrompt).toLowerCase();
  const duration = Math.max(2, Math.min(12, Number.isFinite(input.durationSec) ? input.durationSec : 5));
  const modules: HybridMotionModule[] = [
    moduleEntry("cinematic_camera", "current", "Gerakan kamera lembut menjadi fondasi setiap shot.")
  ];

  const add = (id: MotionModuleId, stage: MotionModuleStage, reason: string) => {
    if (!modules.some(module => module.id === id)) modules.push(moduleEntry(id, stage, reason));
  };

  let label = "Sinematik · gerakan mikro";
  let description = "Kamera bergerak perlahan dengan easing halus; subjek mendapat gerakan mikro jika layer subjek tersedia.";
  let subjectMotion: SubjectMotion = "float";
  let eyeAction: FaceMotionAction = "none";
  let comicFx: ComicFx = "none";
  let zoomFrom = 1.015;
  let zoomTo = 1.055;
  let xFrom = -0.25;
  let xTo = 0.25;
  let yFrom = 0;
  let yTo = 0;

  if (/tidur|terlelap|memejamkan|mata tertutup|sleep|sleeping|eyes closed/.test(text)) {
    label = "Tenang · napas sinematik";
    description = "Gerak napas dan penutupan mata perlahan bila wajah berhasil dideteksi; kamera melakukan push-in yang lembut.";
    subjectMotion = "breathing";
    eyeAction = "close";
    zoomFrom = 1.01;
    zoomTo = 1.06;
    yTo = 0.35;
    add("subject_layer", "conditional", "Pemisahan subjek manusia diperlukan untuk gerak napas terpisah.");
    add("face_motion", "conditional", "Overlay wajah hanya aktif jika landmark wajah berhasil dideteksi.");
    add("puppet_object", "conditional", "Rig mikro anggota tubuh aktif jika pose dan mask subjek terdeteksi.");
  } else if (/berlari|lari|mengejar|run|running|chase/.test(text)) {
    label = "Gerak · mengikuti subjek";
    description = "Kamera mengikuti aksi dengan dorongan horizontal kecil; gerak subjek dibuat terukur, bukan berguncang berlebihan.";
    subjectMotion = "running";
    comicFx = "speed";
    zoomFrom = 1.015;
    zoomTo = 1.065;
    xFrom = -0.6;
    xTo = 0.6;
    add("parallax", "planned", "Depth map dan layer foreground/background akan menjadi modul parallax lanjutan.");
    add("subject_layer", "conditional", "Layer subjek manusia diperlukan untuk gerak mikro terpisah.");
    add("puppet_object", "conditional", "Rig mikro lengan dan kaki mengikuti pose jika landmark terdeteksi.");
  } else if (/jatuh|terjun|drop|falling/.test(text)) {
    label = "Dramatis · gerak jatuh";
    description = "Push-in sinematik dan pergeseran vertikal kecil mengikuti aksi jatuh.";
    subjectMotion = "falling";
    comicFx = "speed";
    zoomFrom = 1.015;
    zoomTo = 1.06;
    yTo = 0.5;
    add("parallax", "planned", "Depth map dan layer terpisah akan memperkuat arah gerak jatuh.");
    add("subject_layer", "conditional", "Layer subjek diperlukan untuk gerak jatuh terpisah.");
    add("puppet_object", "conditional", "Rig mikro lengan dan kaki mengikuti pose jika landmark terdeteksi.");
    add("comic_fx", "planned", "Impact frame dapat ditambahkan pada titik akhir aksi jika cerita membutuhkannya.");
  } else if (/meledak|ledakan|impact|tabrakan|explode|benturan/.test(text)) {
    label = "Dramatis · impact terukur";
    description = "Kamera melakukan dorongan singkat dengan skala subjek yang halus; efek impact penuh menjadi modul lanjutan.";
    subjectMotion = "impact";
    comicFx = "impact";
    zoomFrom = 1.005;
    zoomTo = 1.07;
    add("subject_layer", "conditional", "Layer subjek dapat menerima dorongan skala kecil pada impact.");
    add("comic_fx", "planned", "Impact burst, speed lines, dan freeze-frame dapat dipasang pada momen benturan.");
    add("hand_drawn", "planned", "Aksen garis tangan dapat menegaskan arah benturan tanpa memenuhi layar.");
  } else if (/berkedip|kedip|blink|blinking/.test(text)) {
    label = "Ekspresif · kedipan";
    description = "Kamera tetap tenang; overlay kelopak mata aktif bila wajah terdeteksi jelas.";
    eyeAction = "blink";
    add("face_motion", "conditional", "Overlay wajah menjadi layer ekspresi jika deteksi wajah berhasil.");
  }

  if (/jantung|darah|organ|sel|molekul|proses|cara kerja|mekanisme|mengalir|bereaksi|tumbuh|berubah|mesin|teknologi|sistem tubuh|diagram/.test(text)) {
    add("explainer", "planned", "Diagram, callout, dan visualisasi proses dipilih untuk informasi yang perlu dijelaskan.");
    add("kinetic_type", "planned", "Istilah atau angka penting dapat muncul mengikuti penjelasan narator.");
  }
  if (/misteri|ternyata|mengejutkan|fakta|rahasia|mengapa|kenapa|bayangkan|perhatikan/.test(text)) {
    if (comicFx === "none") comicFx = "reveal";
    add("comic_fx", "current", "Aksen comic reveal lokal mengikuti momen penemuan.");
    add("hand_drawn", "planned", "Aksen gambar tangan dapat mengarahkan perhatian pada detail atau reveal.");
    add("transition", "planned", "Panel reveal atau perpindahan adegan dapat mengikuti momen penemuan.");
  }
  if (/karakter|orang|manusia|wajah|tangan|berjalan|menunjuk|mengangkat|memegang/.test(text)) {
    add("subject_layer", "conditional", "Layer subjek saat ini mendukung gerak mikro manusia.");
    add("puppet_object", "conditional", "Rig mikro lengan dan kaki tersedia untuk karakter manusia yang terdeteksi.");
  }

  return {
    schemaVersion: "1.0-hybrid-motion",
    stylePreset: "pixel-verse-hybrid",
    intensity: "cinematic",
    label,
    description,
    durationSec: duration,
    subjectMotion,
    eyeAction,
    comicFx,
    camera: { zoomFrom, zoomTo, xFrom, xTo, yFrom, yTo, easing: "cinematic-smoothstep" },
    modules
  };
}
