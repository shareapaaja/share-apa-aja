import React, { useEffect, useMemo, useState } from "react";
import "./FreeMotionStudio.css";
import { eyeClosureProgress } from "../utils/faceMotion";
import { buildHybridMotionPlan, type HybridMotionPlan } from "../utils/hybridMotionBlueprint";

type Props = {
  imageUrl: string;
  durationSec: number;
  narration: string;
  imagePrompt: string;
  videoPrompt: string;
};


type MaskResult = {
  categoryMask?: {
    width: number;
    height: number;
    getAsUint8Array(): Uint8Array;
    close?: () => void;
  };
};

type SegmenterInstance = {
  segment(image: HTMLImageElement, callback: (result: MaskResult) => void): void;
  close(): void;
};

type MediaPipeVisionModule = {
  FilesetResolver: { forVisionTasks(url: string): Promise<unknown> };
  ImageSegmenter: {
    createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<SegmenterInstance>;
  };
  FaceLandmarker: {
    createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<{ detect(image: HTMLImageElement): { faceLandmarks?: Array<Array<{ x: number; y: number; z?: number }>> }; close(): void }>;
  };
  PoseLandmarker: {
    createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<{ detect(image: HTMLImageElement): { landmarks?: Array<Array<{ x: number; y: number; visibility?: number }>> }; close(): void }>;
  };
};

type PuppetPart = {
  id: string;
  canvas: HTMLCanvasElement;
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pivotX: number;
  pivotY: number;
  amplitudeDeg: number;
  phase: number;
  kind: "arm" | "leg";
};

type SubjectLayers = {
  backgroundCanvas: HTMLCanvasElement;
  foregroundCanvas: HTMLCanvasElement;
  backgroundUrl: string;
  foregroundUrl: string;
  subjectRatio: number;
  sourceWidth: number;
  sourceHeight: number;
  puppetParts: PuppetPart[];
  faceOverlayUrl?: string;
  faceDetected?: boolean;
  poseStatus: string;
  poseDiagnostics: string;
};

const MEDIAPIPE_VERSION = "1.5.0";
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MEDIAPIPE_VERSION + "/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";


function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      if (error) reject(error);
      else if (image.naturalWidth > 0 && image.naturalHeight > 0) resolve(image);
      else reject(new Error("File gambar berhasil dimuat tetapi dimensinya tidak valid."));
    };
    const timeout = window.setTimeout(() => finish(new Error("Waktu membaca gambar habis. Muat ulang gambar lalu coba lagi.")), 20000);
    image.decoding = "async";
    image.onload = () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) finish();
      else finish(new Error("Browser tidak menemukan dimensi gambar yang valid. Pastikan file PNG, JPG, atau WEBP."));
    };
    image.onerror = () => finish(new Error("Gambar gagal dimuat. Jika berasal dari URL eksternal, server gambar harus mengizinkan CORS; jika gambar lokal, muat ulang dari galeri."));
    try {
      const parsed = new URL(url, window.location.href);
      const isLocalObject = parsed.protocol === "blob:" || parsed.protocol === "data:";
      const isSameOrigin = parsed.origin === window.location.origin;
      // Blob/data and same-origin URLs do not need a CORS-mode image request.
      // Remote images still use anonymous CORS so Canvas can safely read pixels.
      if (!isLocalObject && !isSameOrigin) image.crossOrigin = "anonymous";
    } catch {
      finish(new Error("Alamat gambar tidak valid."));
      return;
    }
    image.src = url;
    if (image.complete) {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) finish();
      else if (image.naturalWidth === 0) finish(new Error("Browser tidak dapat membaca file gambar. Periksa format dan coba pilih ulang."));
    }
  });
}

function canvasToObjectUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (!blob) { reject(new Error("Gagal menyiapkan layer gambar.")); return; }
      resolve(URL.createObjectURL(blob));
    }, "image/png");
  });
}

function actionEnvelope(progress: number, cue: HybridMotionPlan["actionCues"][number]): number {
  const local = (progress - cue.triggerProgress) / Math.max(0.02, cue.durationProgress);
  if (local <= 0 || local >= 1) return 0;
  return Math.sin(Math.PI * local);
}

function createCoverRect(sourceWidth: number, sourceHeight: number, width: number, height: number, zoom: number) {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = width / height;
  let drawW = width;
  let drawH = height;
  if (sourceRatio > targetRatio) drawH = width / sourceRatio;
  else drawW = height * sourceRatio;
  drawW *= zoom;
  drawH *= zoom;
  return { x: (width - drawW) / 2, y: (height - drawH) / 2, width: drawW, height: drawH };
}


/**
 * Reconstructs the pixels behind the segmented subject by propagating the
 * nearest background colour into the subject mask. This is a lightweight
 * browser-only clean plate for small puppet motion; it avoids leaving a
 * second, blurred copy of the character under the moving foreground.
 */
function createCleanBackground(
  image: HTMLImageElement,
  maskCanvas: HTMLCanvasElement,
  backgroundCanvas: HTMLCanvasElement
): void {
  const width = maskCanvas.width;
  const height = maskCanvas.height;
  const total = width * height;
  const sourceCanvas = document.createElement("canvas");
  sourceCanvas.width = width;
  sourceCanvas.height = height;
  const sourceContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });
  const outputContext = sourceCanvas.getContext("2d", { willReadFrequently: true });
  const backgroundContext = backgroundCanvas.getContext("2d");
  if (!sourceContext || !maskContext || !outputContext || !backgroundContext) {
    throw new Error("Canvas rekonstruksi latar tidak tersedia.");
  }
  sourceContext.drawImage(image, 0, 0, width, height);
  const source = sourceContext.getImageData(0, 0, width, height);
  const mask = maskContext.getImageData(0, 0, width, height);
  const nearest = new Int32Array(total);
  nearest.fill(-1);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < total; i++) {
    if (mask.data[i * 4 + 3] === 0) {
      nearest[i] = i;
      queue[tail++] = i;
    }
  }
  if (tail === 0) throw new Error("Mask latar tidak memiliki area referensi.");
  while (head < tail) {
    const current = queue[head++];
    const x = current % width;
    const y = Math.floor(current / width);
    const owner = nearest[current];
    const visit = (next: number) => {
      if (nearest[next] !== -1) return;
      nearest[next] = owner;
      queue[tail++] = next;
    };
    if (x > 0) visit(current - 1);
    if (x + 1 < width) visit(current + 1);
    if (y > 0) visit(current - width);
    if (y + 1 < height) visit(current + width);
  }
  const pixels = source.data;
  for (let i = 0; i < total; i++) {
    if (mask.data[i * 4 + 3] === 0) continue;
    const from = nearest[i] * 4;
    const to = i * 4;
    pixels[to] = pixels[from];
    pixels[to + 1] = pixels[from + 1];
    pixels[to + 2] = pixels[from + 2];
    pixels[to + 3] = 255;
  }
  outputContext.putImageData(source, 0, 0);
  backgroundContext.clearRect(0, 0, backgroundCanvas.width, backgroundCanvas.height);
  backgroundContext.imageSmoothingEnabled = true;
  backgroundContext.imageSmoothingQuality = "high";
  backgroundContext.drawImage(sourceCanvas, 0, 0, backgroundCanvas.width, backgroundCanvas.height);
}


async function createPuppetParts(
  image: HTMLImageElement,
  maskCanvas: HTMLCanvasElement,
  foregroundCanvas: HTMLCanvasElement,
  landmarks: Array<{ x: number; y: number; visibility?: number }>,
  motion: "breathing" | "running" | "falling" | "impact" | "float",
  partialBody = false
): Promise<PuppetPart[]> {
  const point = (index: number) => {
    const p = landmarks[index];
    if (!p || (p.visibility ?? 1) < 0.30) return null;
    return { x: p.x * image.naturalWidth, y: p.y * image.naturalHeight };
  };
  const leftShoulder = point(11), rightShoulder = point(12);
  const shoulderWidth = leftShoulder && rightShoulder
    ? Math.hypot(leftShoulder.x - rightShoulder.x, leftShoulder.y - rightShoulder.y)
    : image.naturalWidth * 0.18;
  const armAmplitude = motion === "running" ? 4.2 : motion === "falling" ? 2.8 : motion === "impact" ? 2.2 : motion === "breathing" ? 0.9 : 1.3;
  const legAmplitude = motion === "running" ? 3.2 : motion === "falling" ? 2.2 : motion === "impact" ? 1.6 : motion === "breathing" ? 0.45 : 0.9;
  const definitions = [
    { id: "left-upper-arm", a: 11, b: 13, pivot: 11, factor: 0.19, kind: "arm" as const, amp: armAmplitude, phase: 0 },
    { id: "left-forearm", a: 13, b: 15, pivot: 13, factor: 0.15, kind: "arm" as const, amp: armAmplitude * 0.72, phase: 0.12 },
    { id: "right-upper-arm", a: 12, b: 14, pivot: 12, factor: 0.19, kind: "arm" as const, amp: armAmplitude, phase: 0.5 },
    { id: "right-forearm", a: 14, b: 16, pivot: 14, factor: 0.15, kind: "arm" as const, amp: armAmplitude * 0.72, phase: 0.62 },
    ...(!partialBody ? [
      { id: "left-thigh", a: 23, b: 25, pivot: 23, factor: 0.27, kind: "leg" as const, amp: legAmplitude, phase: 0.25 },
      { id: "left-shin", a: 25, b: 27, pivot: 25, factor: 0.19, kind: "leg" as const, amp: legAmplitude * 0.68, phase: 0.37 },
      { id: "right-thigh", a: 24, b: 26, pivot: 24, factor: 0.27, kind: "leg" as const, amp: legAmplitude, phase: 0.75 },
      { id: "right-shin", a: 26, b: 28, pivot: 26, factor: 0.19, kind: "leg" as const, amp: legAmplitude * 0.68, phase: 0.87 }
    ] : [])
  ];
  const parts: PuppetPart[] = [];
  const eraseContext = foregroundCanvas.getContext("2d");
  if (!eraseContext) return parts;
  for (const definition of definitions) {
    const a = point(definition.a), b = point(definition.b), pivot = point(definition.pivot);
    if (!a || !b || !pivot) continue;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < Math.max(18, image.naturalHeight * 0.025)) continue;
    const strokeWidth = Math.max(9, shoulderWidth * definition.factor);
    const pad = strokeWidth * 0.9 + 3;
    const x = Math.max(0, Math.floor(Math.min(a.x, b.x) - pad));
    const y = Math.max(0, Math.floor(Math.min(a.y, b.y) - pad));
    const right = Math.min(image.naturalWidth, Math.ceil(Math.max(a.x, b.x) + pad));
    const bottom = Math.min(image.naturalHeight, Math.ceil(Math.max(a.y, b.y) + pad));
    const width = Math.max(1, right - x), height = Math.max(1, bottom - y);
    const patch = document.createElement("canvas");
    patch.width = width; patch.height = height;
    const ctx = patch.getContext("2d");
    if (!ctx) continue;
    ctx.drawImage(image, x, y, width, height, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-in";
    const sx = (x / image.naturalWidth) * maskCanvas.width;
    const sy = (y / image.naturalHeight) * maskCanvas.height;
    const sw = (width / image.naturalWidth) * maskCanvas.width;
    const sh = (height / image.naturalHeight) * maskCanvas.height;
    ctx.drawImage(maskCanvas, sx, sy, sw, sh, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(a.x - x, a.y - y);
    ctx.lineTo(b.x - x, b.y - y);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    const url = await canvasToObjectUrl(patch);
    parts.push({
      id: definition.id, canvas: patch, url, x, y, width, height,
      pivotX: pivot.x, pivotY: pivot.y,
      amplitudeDeg: definition.amp, phase: definition.phase, kind: definition.kind
    });
    eraseContext.save();
    eraseContext.globalCompositeOperation = "destination-out";
    eraseContext.strokeStyle = "#000";
    eraseContext.lineWidth = strokeWidth + 3;
    eraseContext.lineCap = "round";
    eraseContext.beginPath();
    eraseContext.moveTo(a.x, a.y);
    eraseContext.lineTo(b.x, b.y);
    eraseContext.stroke();
    eraseContext.restore();
  }
  return parts;
}

function drawPuppetPart(
  ctx: CanvasRenderingContext2D,
  part: PuppetPart,
  sourceWidth: number,
  sourceHeight: number,
  rect: { x: number; y: number; width: number; height: number },
  offsetX: number,
  offsetY: number,
  t: number,
  actionCues: HybridMotionPlan["actionCues"]
) {
  const scaleX = rect.width / sourceWidth;
  const scaleY = rect.height / sourceHeight;
  const pivotX = rect.x + part.pivotX * scaleX + offsetX;
  const pivotY = rect.y + part.pivotY * scaleY + offsetY;
  const direction = part.phase >= 0.5 ? -1 : 1;
  const baseAngle = Math.sin(t * Math.PI) * part.amplitudeDeg * direction;
  const cueAngle = actionCues.reduce((total, cue) => {
    const envelope = actionEnvelope(t, cue);
    if (!envelope) return total;
    const strength = cue.intensity === "strong" ? 1 : cue.intensity === "medium" ? 0.68 : 0.38;
    const armAction = /^(point|press_or_click|type|lift_or_pick_up|open|close)$/.test(cue.action);
    const legAction = /^(walk|run|fall)$/.test(cue.action);
    if (part.kind === "arm" && armAction) {
      const degrees = cue.action === "point" ? 10 : cue.action === "lift_or_pick_up" ? 8 : 5;
      return total + envelope * degrees * strength * direction;
    }
    if (part.kind === "leg" && legAction) return total + envelope * 6 * strength * direction;
    return total;
  }, 0);
  const angle = (baseAngle + cueAngle) * Math.PI / 180;
  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(angle);
  ctx.drawImage(
    part.canvas,
    rect.x + part.x * scaleX + offsetX - pivotX,
    rect.y + part.y * scaleY + offsetY - pivotY,
    part.width * scaleX,
    part.height * scaleY
  );
  ctx.restore();
}

function drawComicFx(ctx: CanvasRenderingContext2D, width: number, height: number, t: number, effect: "impact" | "reveal" | "none", palette: HybridMotionPlan["visualStyle"]["palette"]) {
  if (effect === "none") return;
  let alpha = 0;
  if (effect === "impact") alpha = Math.max(0, 1 - t / 0.34) * Math.min(1, t / 0.035);
  else alpha = Math.max(0, Math.min(1, (t - 0.08) / 0.18)) * (t > 0.82 ? (1 - t) / 0.18 : 1);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(0.42, alpha));
  ctx.lineJoin = "miter";
  {
    const cx = width * 0.5;
    const cy = height * 0.48;
    const pulse = effect === "impact" ? 1 + t * 0.65 : 1;
    const rays = 26;
    for (let i = 0; i < rays; i++) {
      const a = (Math.PI * 2 * i) / rays;
      const inner = Math.min(width, height) * (effect === "impact" ? 0.10 : 0.22);
      const outer = Math.min(width, height) * (effect === "impact" ? 0.56 : 0.68) * pulse;
      const spread = Math.PI / rays * 0.34;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - spread) * inner, cy + Math.sin(a - spread) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.lineTo(cx + Math.cos(a + spread) * inner, cy + Math.sin(a + spread) * inner);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? palette.primary : palette.highlight;
      ctx.fill();
      ctx.strokeStyle = palette.nearBlack;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,255,255,0.20)";
    for (let y = cy - 90; y < cy + 90; y += 15) for (let x = cx - 90; x < cx + 90; x += 15) {
      if (((x + y) / 15) % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

export const FreeMotionStudio: React.FC<Props> = ({ imageUrl, durationSec, narration, imagePrompt, videoPrompt }) => {
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [layers, setLayers] = useState<SubjectLayers | null>(null);
  const plan = useMemo(() => buildHybridMotionPlan({ narration, imagePrompt, videoPrompt, durationSec }), [narration, imagePrompt, videoPrompt, durationSec]);

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    setMessage("");
    setLayers(null);
  }, [imageUrl]);

  useEffect(() => {
    return () => {
      if (layers?.backgroundUrl) URL.revokeObjectURL(layers.backgroundUrl);
      if (layers?.foregroundUrl) URL.revokeObjectURL(layers.foregroundUrl);
      if (layers?.faceOverlayUrl) URL.revokeObjectURL(layers.faceOverlayUrl);
      layers?.puppetParts.forEach(part => URL.revokeObjectURL(part.url));
    };
  }, [layers]);

  async function detectAndSeparateSubject() {
    if (!imageUrl || detecting) return;
    setDetecting(true);
    setMessage("Memuat model segmentasi gratis dan mendeteksi subjek manusia di perangkat…");
    setPlaying(false);
    let segmenter: SegmenterInstance | null = null;
    let poseLandmarker: { detect(image: HTMLImageElement): { landmarks?: Array<Array<{ x: number; y: number; visibility?: number }>> }; close(): void } | null = null;
    let backgroundUrl = "";
    let foregroundUrl = "";
    let faceOverlayUrl = "";
    let puppetParts: PuppetPart[] = [];
    let poseStatus = "Deteksi pose belum dijalankan.";
    let poseDiagnostics = "Visibilitas landmark: belum tersedia.";
    try {
      const moduleUrl = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MEDIAPIPE_VERSION + "/vision_bundle.mjs";
      const vision = await import(/* @vite-ignore */ moduleUrl) as unknown as MediaPipeVisionModule;
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_URL);
      segmenter = await vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: "CPU" },
        runningMode: "IMAGE",
        outputCategoryMask: true,
        outputConfidenceMasks: false
      });
      const image = await loadImage(imageUrl);
      const mask = await new Promise<{ width: number; height: number; data: Uint8Array }>((resolve, reject) => {
        try {
          segmenter!.segment(image, result => {
            const categoryMask = result.categoryMask;
            if (!categoryMask) {
              reject(new Error("Model tidak menghasilkan mask subjek."));
              return;
            }
            try {
              // Copy the WASM-backed mask while still inside MediaPipe's callback.
              resolve({
                width: categoryMask.width,
                height: categoryMask.height,
                data: categoryMask.getAsUint8Array().slice()
              });
            } catch (error) {
              reject(error);
            }
          });
        } catch (error) {
          reject(error);
        }
      });
      const categories = mask.data;
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = mask.width;
      maskCanvas.height = mask.height;
      const maskContext = maskCanvas.getContext("2d");
      if (!maskContext) throw new Error("Canvas mask tidak tersedia.");
      const maskPixels = maskContext.createImageData(mask.width, mask.height);
      let subjectPixels = 0;
      for (let i = 0; i < categories.length; i++) {
        const offset = i * 4;
        const isSubject = categories[i] !== 0;
        if (isSubject) subjectPixels++;
        maskPixels.data[offset] = 255;
        maskPixels.data[offset + 1] = 255;
        maskPixels.data[offset + 2] = 255;
        maskPixels.data[offset + 3] = isSubject ? 255 : 0;
      }
      maskContext.putImageData(maskPixels, 0, 0);

      // Slightly grow the subject matte to reduce background-colour halos
      // around hair, clothing and other soft segmentation boundaries.
      const dilationRadius = Math.max(2, Math.round(Math.min(mask.width, mask.height) * 0.006));
      const grownMaskCanvas = document.createElement("canvas");
      grownMaskCanvas.width = mask.width;
      grownMaskCanvas.height = mask.height;
      const grownMaskContext = grownMaskCanvas.getContext("2d", { willReadFrequently: true });
      if (!grownMaskContext) throw new Error("Canvas perluasan mask tidak tersedia.");
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          grownMaskContext.drawImage(maskCanvas, dx * dilationRadius, dy * dilationRadius);
        }
      }
      maskContext.putImageData(grownMaskContext.getImageData(0, 0, mask.width, mask.height), 0, 0);

      const subjectRatio = subjectPixels / Math.max(1, categories.length);
      if (subjectRatio < 0.015 || subjectRatio > 0.97) throw new Error("Subjek manusia tidak terdeteksi dengan cukup jelas. Gambar tetap bisa memakai gerakan kamera.");

      const backgroundCanvas = document.createElement("canvas");
      backgroundCanvas.width = image.naturalWidth;
      backgroundCanvas.height = image.naturalHeight;
      const backgroundContext = backgroundCanvas.getContext("2d");
      const foregroundCanvas = document.createElement("canvas");
      foregroundCanvas.width = image.naturalWidth;
      foregroundCanvas.height = image.naturalHeight;
      const foregroundContext = foregroundCanvas.getContext("2d");
      if (!backgroundContext || !foregroundContext) throw new Error("Canvas pemisahan subjek tidak tersedia.");

      createCleanBackground(image, maskCanvas, backgroundCanvas);
      foregroundContext.drawImage(image, 0, 0);
      foregroundContext.globalCompositeOperation = "destination-in";
      foregroundContext.drawImage(maskCanvas, 0, 0, image.naturalWidth, image.naturalHeight);
      foregroundContext.globalCompositeOperation = "source-over";

      const poseOptions = (modelAssetPath: string) => ({
        baseOptions: { modelAssetPath, delegate: "CPU" },
        runningMode: "IMAGE",
        numPoses: 1,
        minPoseDetectionConfidence: 0.30,
        minPosePresenceConfidence: 0.30
      });
      const poseLiteUrl = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
      const poseFloat32Url = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float32/1/pose_landmarker_lite.task";
      type PosePoint = { x: number; y: number; visibility?: number };
      let pose: PosePoint[] | undefined;
      let poseModelNote = "";
      try {
        poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, poseOptions(poseLiteUrl));
      } catch {
        try {
          poseLandmarker = await vision.PoseLandmarker.createFromOptions(fileset, poseOptions(poseFloat32Url));
          poseModelNote = "Model kompatibilitas float32.";
        } catch (fallbackError) {
          const detail = fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
          poseStatus = "Deteksi pose tidak tersedia: " + detail;
        }
      }
      const hasUsableArmLandmarks = (candidate?: PosePoint[]) => {
        if (!candidate) return false;
        const visible = (index: number) => !!candidate[index] && (candidate[index].visibility ?? 1) >= 0.30;
        return (visible(11) && visible(13)) || (visible(13) && visible(15)) ||
          (visible(12) && visible(14)) || (visible(14) && visible(16));
      };
      let cropRetryAttempted = false;
      if (poseLandmarker) {
        // Retry not only when pose is absent, but also when the full-image
        // result lacks a usable visible arm segment for partial-body motion.
        pose = poseLandmarker.detect(image).landmarks?.[0];
        if (!hasUsableArmLandmarks(pose)) {
          cropRetryAttempted = true;
          let minX = mask.width, minY = mask.height, maxX = -1, maxY = -1;
          const maskData = maskContext.getImageData(0, 0, mask.width, mask.height).data;
          for (let y = 0; y < mask.height; y += 2) for (let x = 0; x < mask.width; x += 2) {
            if (maskData[(y * mask.width + x) * 4 + 3] > 0) {
              minX = Math.min(minX, x); minY = Math.min(minY, y);
              maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
            }
          }
          if (maxX > minX && maxY > minY) {
            const padX = Math.round((maxX - minX) * 0.18);
            const padY = Math.round((maxY - minY) * 0.18);
            const cropX = Math.max(0, minX - padX) * image.naturalWidth / mask.width;
            const cropY = Math.max(0, minY - padY) * image.naturalHeight / mask.height;
            const cropRight = Math.min(mask.width, maxX + padX) * image.naturalWidth / mask.width;
            const cropBottom = Math.min(mask.height, maxY + padY) * image.naturalHeight / mask.height;
            const cropWidth = Math.max(1, cropRight - cropX);
            const cropHeight = Math.max(1, cropBottom - cropY);
            const scale = Math.min(3, Math.max(1, 720 / Math.max(cropWidth, cropHeight)));
            const cropCanvas = document.createElement("canvas");
            cropCanvas.width = Math.max(1, Math.round(cropWidth * scale));
            cropCanvas.height = Math.max(1, Math.round(cropHeight * scale));
            const cropContext = cropCanvas.getContext("2d");
            if (cropContext) {
              cropContext.imageSmoothingEnabled = true;
              cropContext.imageSmoothingQuality = "high";
              cropContext.drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, cropCanvas.width, cropCanvas.height);
              let cropUrl = "";
              try {
                cropUrl = await canvasToObjectUrl(cropCanvas);
                const cropImage = await loadImage(cropUrl);
                const cropPose = poseLandmarker.detect(cropImage).landmarks?.[0];
                if (cropPose?.length) {
                  const mappedCropPose = cropPose.map(point => ({
                    ...point,
                    x: (cropX + point.x * cropWidth) / image.naturalWidth,
                    y: (cropY + point.y * cropHeight) / image.naturalHeight
                  }));
                  if (hasUsableArmLandmarks(mappedCropPose)) {
                    pose = mappedCropPose;
                    poseStatus = "Landmark lengan ditemukan setelah crop subjek diperbesar.";
                  } else if (!pose) {
                    pose = mappedCropPose;
                  }
                }
              } finally {
                if (cropUrl) URL.revokeObjectURL(cropUrl);
              }
            }
          }
        }
      }
      const landmarkLabels = [
        { index: 11, label: "bahu kiri" }, { index: 12, label: "bahu kanan" },
        { index: 13, label: "siku kiri" }, { index: 14, label: "siku kanan" },
        { index: 15, label: "pergelangan kiri" }, { index: 16, label: "pergelangan kanan" }
      ];
      poseDiagnostics = landmarkLabels.map(item => {
        const point = pose?.[item.index];
        const visibility = point ? Math.round((point.visibility ?? 1) * 100) : 0;
        return item.label + " " + (point ? visibility + "%" : "—");
      }).join(" · ");
      if (!pose) {
        poseStatus = poseStatus.startsWith("Deteksi pose tidak tersedia:")
          ? poseStatus
          : "Model pose aktif, tetapi kerangka tubuh belum terbaca pada gambar penuh maupun crop subjek.";
      } else {
        // A person under a blanket is treated as a partial-body subject:
        // only visible arm segments are eligible; hidden hips/legs are never animated.
        puppetParts = await createPuppetParts(image, maskCanvas, foregroundCanvas, pose, plan.subjectMotion, false);
        const armPointCount = [11, 12, 13, 14, 15, 16].filter(index => pose?.[index] && (pose[index].visibility ?? 1) >= 0.30).length;
        const legPointCount = [23, 24, 25, 26, 27, 28].filter(index => pose?.[index] && (pose[index].visibility ?? 1) >= 0.30).length;
        poseStatus = puppetParts.length
          ? "Pose terdeteksi; " + puppetParts.length + " bagian rig siap dianimasikan. Landmark lengan: " + armPointCount + "/6 · kaki: " + legPointCount + "/6. Bagian tubuh hanya digerakkan jika landmark terlihat jelas."
          : "Pose terdeteksi tetapi landmark belum cukup kuat (lengan " + armPointCount + "/6 · kaki " + legPointCount + "/6; crop ulang " + (cropRetryAttempted ? "sudah dicoba" : "tidak diperlukan") + "). Mode gerakan kamera digunakan; tidak ada perpindahan badan paksa.";
      }
      if (poseModelNote) poseStatus = poseStatus + " " + poseModelNote;
      backgroundUrl = await canvasToObjectUrl(backgroundCanvas);
      foregroundUrl = await canvasToObjectUrl(foregroundCanvas);
      // Facial overlays are intentionally disabled by default: avoid asymmetric or black-eye artifacts until both eyes pass dedicated validation.
      faceOverlayUrl = "";
      setLayers({
        backgroundCanvas, foregroundCanvas, backgroundUrl, foregroundUrl, subjectRatio,
        sourceWidth: image.naturalWidth, sourceHeight: image.naturalHeight, puppetParts, poseStatus, poseDiagnostics,
        faceOverlayUrl: undefined, faceDetected: false
      });
      setMessage(puppetParts.length
        ? "Subjek berhasil dipisahkan. " + poseStatus
        : "Subjek berhasil dipisahkan. " + poseStatus + " Gerakan kamera dan subjek mikro tetap tersedia.");
    } catch (error) {
      if (backgroundUrl) URL.revokeObjectURL(backgroundUrl);
      if (foregroundUrl) URL.revokeObjectURL(foregroundUrl);
      if (faceOverlayUrl) URL.revokeObjectURL(faceOverlayUrl);
      puppetParts.forEach(part => URL.revokeObjectURL(part.url));
      setLayers(null);
      setMessage(error instanceof Error ? error.message : "Deteksi subjek gagal. Gerakan kamera tetap tersedia.");
    } finally {
      if (poseLandmarker) poseLandmarker.close();
      if (segmenter) segmenter.close();
      setDetecting(false);
    }
  }

  async function exportWebM() {
    if (!imageUrl || exporting) return;
    if (typeof MediaRecorder === "undefined" || !HTMLCanvasElement.prototype.captureStream) {
      setMessage("Browser ini belum mendukung ekspor video WebM. Coba Chrome atau Edge terbaru.");
      return;
    }
    setExporting(true);
    setProgress(0);
    setMessage("");
    let objectUrl = "";
    let backgroundImage: HTMLImageElement | null = null;
    let foregroundImage: HTMLImageElement | null = null;
    let eyelidImage: HTMLImageElement | null = null;
    try {
      const img = await loadImage(imageUrl);
      if (layers) {
        backgroundImage = await loadImage(layers.backgroundUrl);
        foregroundImage = await loadImage(layers.foregroundUrl);
        if (layers.faceOverlayUrl) eyelidImage = await loadImage(layers.faceOverlayUrl);
      }
      const width = 720;
      const height = 1280;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia.");
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      const stopped = new Promise<void>((resolve, reject) => {
        recorder.onstop = () => resolve();
        recorder.onerror = () => reject(new Error("Perekaman video gagal di browser."));
      });
      const ms = Math.max(2000, Math.min(12000, plan.durationSec * 1000));
      const start = performance.now();
      const draw = (now: number) => {
        const t = Math.min(1, (now - start) / ms);
        const eased = t * t * (3 - 2 * t);
        const cameraZoom = plan.camera.zoomFrom + (plan.camera.zoomTo - plan.camera.zoomFrom) * eased;
        const shakeEnvelope = t < 0.125 ? 1 - t / 0.125 : 0;
        const shakeX = Math.sin(t * Math.PI * 40) * 2.2 * shakeEnvelope;
        const shakeY = Math.cos(t * Math.PI * 34) * 1.4 * shakeEnvelope;
        const px = plan.camera.xFrom + (plan.camera.xTo - plan.camera.xFrom) * eased + shakeX;
        const py = plan.camera.yFrom + (plan.camera.yTo - plan.camera.yFrom) * eased + shakeY;
        ctx!.fillStyle = plan.visualStyle.palette.nearBlack;
        ctx!.fillRect(0, 0, width, height);
        const hasValidatedRig = Boolean(layers && layers.puppetParts.length > 0 && backgroundImage && foregroundImage);
        if (hasValidatedRig) {
          // Keep the separated layers registered to the same camera transform.
          // Independent foreground enlargement is intentionally disabled: the
          // reconstructed plate is approximate and must not expose duplicate edges.
          const rect = createCoverRect(img.naturalWidth, img.naturalHeight, width, height, cameraZoom);
          ctx!.drawImage(backgroundImage!, rect.x + px, rect.y + py, rect.width, rect.height);
          ctx!.drawImage(foregroundImage!, rect.x + px, rect.y + py, rect.width, rect.height);
          const puppetRect = rect;
          layers!.puppetParts.forEach(part => drawPuppetPart(ctx!, part, img.naturalWidth, img.naturalHeight, puppetRect, px, py, t, plan.actionCues));
        } else {
          // Safe no-rig fallback: animate the original image as one intact layer.
          // A tiny whole-frame breathing pulse avoids moving a cutout over an
          // imperfectly reconstructed background (the source of the double image).
          const breath = plan.subjectMotion === "breathing" ? Math.sin(t * Math.PI) : 0;
          const wholeImageZoom = cameraZoom * (1 + 0.006 * breath);
          const rect = createCoverRect(img.naturalWidth, img.naturalHeight, width, height, wholeImageZoom);
          ctx!.drawImage(img, rect.x + px, rect.y + py - 2 * breath, rect.width, rect.height);
        }
        if (false && eyelidImage && plan.eyeAction !== "none") {
          ctx!.globalAlpha = eyeClosureProgress(t, plan.eyeAction);
          ctx!.globalAlpha = 1;
        }
        drawComicFx(ctx, width, height, t, plan.comicFx, plan.visualStyle.palette);
        setProgress(Math.round(t * 100));
        if (t < 1) requestAnimationFrame(draw);
        else {
          recorder.stop();
          stream.getTracks().forEach(track => track.stop());
        }
      };
      recorder.start();
      requestAnimationFrame(draw);
      await stopped;
      const blob = new Blob(chunks, { type: "video/webm" });
      if (!blob.size) throw new Error("File video kosong.");
      objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = "share-apa-aja-motion-" + Date.now() + ".webm";
      anchor.click();
      setMessage("Video WebM berhasil dibuat secara lokal di browser. Tidak memakai kredit API.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ekspor video gagal.");
    } finally {
      if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
      setExporting(false);
    }
  }

  return <section className="free-motion-studio">
    <div className="free-motion-heading">
      <div><span>FREE MOTION ENGINE · ON-DEVICE AI</span><h4>Gerakkan Gambar</h4></div>
      <span className="free-motion-free">Tanpa kredit API</span>
    </div>
    <div className="free-motion-plan"><strong>{plan.label}</strong><p>{plan.description}</p><small>Blueprint {plan.schemaVersion} · {plan.intensity} · Durasi {plan.durationSec.toFixed(1)} detik · 720 × 1280 · 30 fps</small><small>Modul: {plan.modules.map(module => module.id.replaceAll("_", " ") + " [" + module.stage + "]").join(" · ")} · Comic FX: {plan.comicFx}</small><small>Gaya: {plan.visualStyle.name} · Cue narasi: {plan.actionCues.length} · timing estimasi dari posisi frasa</small>{plan.actionCues.length > 0 && <small>{plan.actionCues.map(cue => cue.sourcePhrase + " → " + cue.action.replaceAll("_", " ")).join(" · ")}</small>}</div>
    <div className={"free-motion-preview" + (playing ? " is-playing" : "") + (layers && !layers.puppetParts.length ? " no-rig" : "")} style={{ ["--motion-duration" as string]: plan.durationSec + "s", ["--motion-zoom-from" as string]: plan.camera.zoomFrom, ["--motion-zoom-to" as string]: plan.camera.zoomTo, ["--motion-x-from" as string]: plan.camera.xFrom + "px", ["--motion-x-to" as string]: plan.camera.xTo + "px", ["--motion-y-from" as string]: plan.camera.yFrom + "px", ["--motion-y-to" as string]: plan.camera.yTo + "px" } as React.CSSProperties}>
      <div className="free-motion-camera">
        <img className="free-motion-base" src={layers && !layers.puppetParts.length ? imageUrl : layers?.backgroundUrl || imageUrl} alt="Latar gambar untuk preview gerakan" />
        {layers && layers.puppetParts.length > 0 && <img className="free-motion-subject" src={layers.foregroundUrl} alt="Subjek yang dipisahkan otomatis" />}
        {layers?.puppetParts.length ? <div className={"free-motion-puppet-layer subject-" + plan.subjectMotion} aria-hidden="true">
          {(() => {
            const previewRect = createCoverRect(layers.sourceWidth, layers.sourceHeight, 900, 1600, 1);
            const scaleX = previewRect.width / layers.sourceWidth;
            const scaleY = previewRect.height / layers.sourceHeight;
            return layers.puppetParts.map(part => <img
              key={part.id}
              className={"free-motion-puppet-part puppet-" + part.kind}
              src={part.url}
              alt=""
              style={{
                left: ((previewRect.x + part.x * scaleX) / 900 * 100) + "%",
                top: ((previewRect.y + part.y * scaleY) / 1600 * 100) + "%",
                width: (part.width * scaleX / 900 * 100) + "%",
                height: (part.height * scaleY / 1600 * 100) + "%",
                transformOrigin: (((part.pivotX - part.x) / part.width) * 100) + "% " + (((part.pivotY - part.y) / part.height) * 100) + "%",
                ["--puppet-mid" as string]: ((part.phase >= 0.5 ? -1 : 1) * part.amplitudeDeg) + "deg",
                ["--cue-rotate" as string]: ((part.phase >= 0.5 ? -1 : 1) * 9) + "deg",
                animation: ["free-motion-puppet-swing " + plan.durationSec + "s ease-in-out infinite", ...plan.actionCues.filter(cue => part.kind === "arm" ? /^(point|press_or_click|type|lift_or_pick_up|open|close)$/.test(cue.action) : /^(walk|run|fall)$/.test(cue.action)).map(cue => "free-motion-puppet-action " + Math.max(0.2, cue.durationProgress * plan.durationSec) + "s ease-out " + cue.triggerProgress * plan.durationSec + "s both")].join(", "),
                animationPlayState: playing ? "running" : "paused"
              } as React.CSSProperties}
            />)
          })()}
        </div> : null}
        {layers?.faceOverlayUrl && plan.eyeAction !== "none" && <img className={"free-motion-eyelids eye-" + plan.eyeAction} src={layers.faceOverlayUrl} alt="Lapisan animasi kelopak mata" />}
        {plan.comicFx !== "none" && <div className={"free-motion-comic-fx fx-" + plan.comicFx} aria-hidden="true" />}
        {plan.actionCues.map(cue => <div key={cue.id} className="free-motion-cue-marker" title={cue.sourcePhrase + " → " + cue.action} style={{ left: cue.triggerProgress * 100 + "%", animationDelay: cue.triggerProgress * plan.durationSec + "s", animationDuration: Math.max(0.2, cue.durationProgress * plan.durationSec) + "s" }} aria-hidden="true" />)}
      </div>
    </div>
    <div className="free-motion-actions">
      <button type="button" onClick={() => void detectAndSeparateSubject()} disabled={detecting || exporting}>{detecting ? "Mendeteksi subjek…" : layers ? "Deteksi ulang subjek" : "Deteksi & Pisahkan Subjek"}</button>
      <button type="button" onClick={() => setPlaying(value => !value)}>{playing ? "Jeda Preview" : "▶ Preview Gerakan"}</button>
      <button type="button" onClick={() => void exportWebM()} disabled={exporting || detecting}>{exporting ? "Merender " + progress + "%" : "Ekspor Video WebM"}</button>
    </div>
    {layers && <small className="free-motion-detected" role="status">Subjek terdeteksi · {Math.round(layers.subjectRatio * 100)}% area gambar · {layers.faceDetected ? "wajah dan mata terdeteksi" : "wajah tidak terdeteksi"} · {layers.puppetParts.length ? layers.puppetParts.length + " rig lengan/kaki" : "rig tubuh tidak tersedia"} · {layers.poseStatus} · pemrosesan lokal</small>}
    {layers && <small className="free-motion-detected free-motion-pose-diagnostics" role="status">Visibilitas landmark (0–100%): {layers.poseDiagnostics}</small>}
    <p className="free-motion-disclaimer">AI lokal mencoba memisahkan subjek dan mendeteksi pose. Rig hanya digunakan jika landmark cukup jelas. Animasi wajah dan mata dinonaktifkan untuk mencegah artefak; jika deteksi tidak meyakinkan, gerakan kamera menjadi fallback. Gambar sumber dipertahankan utuh dalam framing contain dan diproses di browser.</p>
    {message && <small className="free-motion-message" role="status">{message}</small>}
  </section>;
};
