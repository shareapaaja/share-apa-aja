export type FaceMotionAction = "close" | "blink" | "none";

type Landmark = { x: number; y: number; z?: number };
type FaceLandmarkerResult = { faceLandmarks?: Landmark[][] };
type FaceLandmarkerInstance = { detect(image: HTMLImageElement): FaceLandmarkerResult; close(): void };
type FaceLandmarkerFactory = { createFromOptions(fileset: unknown, options: Record<string, unknown>): Promise<FaceLandmarkerInstance> };

const FACE_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

function distance(a: Landmark, b: Landmark, width: number, height: number): number {
  return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
}

function averageColor(data: Uint8ClampedArray, width: number, height: number, x: number, y: number): [number, number, number] {
  const cx = Math.max(2, Math.min(width - 3, Math.round(x)));
  const cy = Math.max(2, Math.min(height - 3, Math.round(y)));
  let r = 0, g = 0, b = 0, count = 0;
  for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
    const i = ((cy + oy) * width + cx + ox) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; count++;
  }
  return [Math.round(r / count), Math.round(g / count), Math.round(b / count)];
}

function buildEyelidPatch(ctx: CanvasRenderingContext2D, imageData: ImageData, width: number, height: number, landmarks: Landmark[], cornerA: number, cornerB: number, upper: number, lower: number) {
  const a = landmarks[cornerA], b = landmarks[cornerB], top = landmarks[upper], bottom = landmarks[lower];
  if (!a || !b || !top || !bottom) return false;
  const cx = (a.x + b.x) * 0.5 * width;
  const cy = (top.y + bottom.y) * 0.5 * height;
  const eyeWidth = distance(a, b, width, height);
  const eyeHeight = distance(top, bottom, width, height);
  if (eyeWidth < 12 || eyeHeight < 1) return false;
  const angle = Math.atan2((b.y - a.y) * height, (b.x - a.x) * width);
  const [r, g, blue] = averageColor(imageData.data, width, height, cx, cy - eyeWidth * 0.2);
  const light = "rgb(" + Math.min(255, r + 8) + "," + Math.min(255, g + 8) + "," + Math.min(255, blue + 8) + ")";
  const base = "rgb(" + r + "," + g + "," + blue + ")";
  const dark = "rgba(" + Math.max(0, r - 42) + "," + Math.max(0, g - 42) + "," + Math.max(0, blue - 42) + ",0.72)";
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.filter = "blur(1.1px)";
  const rx = eyeWidth * 0.57;
  const ry = Math.max(eyeHeight * 1.15, eyeWidth * 0.15);
  const gradient = ctx.createLinearGradient(0, -ry, 0, ry);
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, base);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.filter = "none";
  ctx.strokeStyle = dark;
  ctx.lineWidth = Math.max(1.2, eyeWidth * 0.025);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-eyeWidth * 0.48, 0);
  ctx.quadraticCurveTo(0, eyeHeight * 0.18, eyeWidth * 0.48, 0);
  ctx.stroke();
  ctx.restore();
  return true;
}

export async function createFaceMotionOverlay(image: HTMLImageElement, fileset: unknown, FaceLandmarker: FaceLandmarkerFactory): Promise<string | null> {
  let landmarker: FaceLandmarkerInstance | null = null;
  try {
    landmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE", numFaces: 1, outputFaceBlendshapes: true
    });
    const landmarks = landmarker.detect(image).faceLandmarks?.[0];
    if (!landmarks || landmarks.length < 468) return null;
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const source = document.createElement("canvas");
    source.width = image.naturalWidth;
    source.height = image.naturalHeight;
    const sourceContext = source.getContext("2d", { willReadFrequently: true });
    if (!sourceContext) return null;
    sourceContext.drawImage(image, 0, 0);
    const imageData = sourceContext.getImageData(0, 0, source.width, source.height);
    const right = buildEyelidPatch(ctx, imageData, canvas.width, canvas.height, landmarks, 33, 133, 159, 145);
    const left = buildEyelidPatch(ctx, imageData, canvas.width, canvas.height, landmarks, 263, 362, 386, 374);
    if (!right && !left) return null;
    return await new Promise<string | null>(resolve => {
      canvas.toBlob(blob => resolve(blob ? URL.createObjectURL(blob) : null), "image/png");
    });
  } finally {
    landmarker?.close();
  }
}

export function eyeClosureProgress(t: number, action: FaceMotionAction): number {
  if (action === "close") {
    const p = Math.max(0, Math.min(1, (t - 0.42) / 0.26));
    return p * p * (3 - 2 * p);
  }
  if (action === "blink") {
    if (t < 0.42 || t > 0.54) return 0;
    if (t <= 0.48) return (t - 0.42) / 0.06;
    return 1 - (t - 0.48) / 0.06;
  }
  return 0;
}
