import React, { useEffect, useMemo, useState } from "react";
import "./FreeMotionStudio.css";
import { createFaceMotionOverlay, eyeClosureProgress, type FaceMotionAction } from "../utils/faceMotion";

type Props = {
  imageUrl: string;
  durationSec: number;
  narration: string;
  imagePrompt: string;
  videoPrompt: string;
};

type SubjectMotion = "breathing" | "running" | "falling" | "impact" | "float";
type MotionPlan = {
  label: string;
  description: string;
  zoomFrom: number;
  zoomTo: number;
  xFrom: number;
  xTo: number;
  yFrom: number;
  yTo: number;
  durationSec: number;
  subjectMotion: SubjectMotion;
  eyeAction: FaceMotionAction;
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
};

type SubjectLayers = {
  backgroundCanvas: HTMLCanvasElement;
  foregroundCanvas: HTMLCanvasElement;
  backgroundUrl: string;
  foregroundUrl: string;
  subjectRatio: number;
  faceOverlayUrl?: string;
  faceDetected?: boolean;
};

const MEDIAPIPE_VERSION = "1.5.0";
const WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MEDIAPIPE_VERSION + "/wasm";
const MODEL_URL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite";

function inferMotion(narration: string, imagePrompt: string, videoPrompt: string, durationSec: number): MotionPlan {
  const text = (narration + " " + imagePrompt + " " + videoPrompt).toLowerCase();
  const duration = Math.max(2, Math.min(12, Number.isFinite(durationSec) ? durationSec : 5));
  if (/tidur|terlelap|memejamkan|mata tertutup|sleep|sleeping|eyes closed/.test(text)) {
    return { label: "Tenang · subjek bernapas", description: "Tubuh mendapat gerak napas halus; jika wajah terdeteksi, kelopak mata juga menutup perlahan mengikuti narasi tidur.", zoomFrom: 1.01, zoomTo: 1.07, xFrom: 0, xTo: 0, yFrom: 0, yTo: 0.5, durationSec: duration, subjectMotion: "breathing", eyeAction: "close" };
  }
  if (/berlari|lari|mengejar|run|running|chase/.test(text)) {
    return { label: "Enerjik · subjek bergerak", description: "Subjek manusia diberi gerak naik-turun dan sedikit ayunan horizontal; kamera tetap menjadi lapisan terpisah.", zoomFrom: 1.02, zoomTo: 1.08, xFrom: -1, xTo: 1, yFrom: 0, yTo: 0, durationSec: duration, subjectMotion: "running", eyeAction: "none" };
  }
  if (/jatuh|terjun|drop|falling/.test(text)) {
    return { label: "Dramatis · subjek jatuh", description: "Lapisan subjek manusia bergerak turun secara terpisah dari latar.", zoomFrom: 1.02, zoomTo: 1.06, xFrom: 0, xTo: 0, yFrom: 0, yTo: 0, durationSec: duration, subjectMotion: "falling", eyeAction: "none" };
  }
  if (/meledak|ledakan|impact|tabrakan|explode/.test(text)) {
    return { label: "Dramatis · impact subjek", description: "Lapisan subjek diberi dorongan singkat saat momen impact.", zoomFrom: 1, zoomTo: 1.08, xFrom: 0, xTo: 0, yFrom: 0, yTo: 0, durationSec: duration, subjectMotion: "impact", eyeAction: "none" };
  }
  if (/berkedip|kedip|blink|blinking/.test(text)) return { label: "Ekspresif · kedipan mata", description: "Landmark wajah mendeteksi posisi mata dan menambahkan animasi kedip lokal jika wajah terlihat jelas.", zoomFrom: 1.02, zoomTo: 1.07, xFrom: -0.5, xTo: 0.5, yFrom: 0, yTo: 0, durationSec: duration, subjectMotion: "float", eyeAction: "blink" };
  return { label: "Sinematik · subjek melayang halus", description: "Subjek manusia dipisahkan dari latar dan diberi gerakan mikro yang lembut.", zoomFrom: 1.02, zoomTo: 1.07, xFrom: -0.5, xTo: 0.5, yFrom: 0, yTo: 0, durationSec: duration, subjectMotion: "float", eyeAction: "none" };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Gambar tidak dapat dibaca. Pastikan gambar tersedia dan mengizinkan akses lintas origin."));
    image.src = url;
    if (image.complete && image.naturalWidth) resolve(image);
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

function createCoverRect(sourceWidth: number, sourceHeight: number, width: number, height: number, zoom: number) {
  const sourceRatio = sourceWidth / sourceHeight;
  const targetRatio = width / height;
  let drawW = width;
  let drawH = height;
  if (sourceRatio > targetRatio) drawW = height * sourceRatio;
  else drawH = width / sourceRatio;
  drawW *= zoom;
  drawH *= zoom;
  return { x: (width - drawW) / 2, y: (height - drawH) / 2, width: drawW, height: drawH };
}

export const FreeMotionStudio: React.FC<Props> = ({ imageUrl, durationSec, narration, imagePrompt, videoPrompt }) => {
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [layers, setLayers] = useState<SubjectLayers | null>(null);
  const plan = useMemo(() => inferMotion(narration, imagePrompt, videoPrompt, durationSec), [narration, imagePrompt, videoPrompt, durationSec]);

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
    };
  }, [layers]);

  async function detectAndSeparateSubject() {
    if (!imageUrl || detecting) return;
    setDetecting(true);
    setMessage("Memuat model segmentasi gratis dan mendeteksi subjek manusia di perangkat…");
    setPlaying(false);
    let segmenter: SegmenterInstance | null = null;
    let backgroundUrl = "";
    let foregroundUrl = "";
    let faceOverlayUrl = "";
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
      const result = await new Promise<MaskResult>((resolve, reject) => {
        try { segmenter?.segment(image, resolve); } catch (error) { reject(error); }
      });
      const mask = result.categoryMask;
      if (!mask) throw new Error("Model tidak menghasilkan mask subjek.");
      const categories = mask.getAsUint8Array();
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

      backgroundContext.filter = "blur(12px)";
      backgroundContext.drawImage(image, -18, -18, image.naturalWidth + 36, image.naturalHeight + 36);
      backgroundContext.filter = "none";
      foregroundContext.drawImage(image, 0, 0);
      foregroundContext.globalCompositeOperation = "destination-in";
      foregroundContext.drawImage(maskCanvas, 0, 0, image.naturalWidth, image.naturalHeight);
      foregroundContext.globalCompositeOperation = "source-over";

      backgroundUrl = await canvasToObjectUrl(backgroundCanvas);
      foregroundUrl = await canvasToObjectUrl(foregroundCanvas);
      try { faceOverlayUrl = (await createFaceMotionOverlay(image, fileset, vision.FaceLandmarker)) || ""; } catch { faceOverlayUrl = ""; }
      setLayers({ backgroundCanvas, foregroundCanvas, backgroundUrl, foregroundUrl, subjectRatio, faceOverlayUrl: faceOverlayUrl || undefined, faceDetected: Boolean(faceOverlayUrl) });
      setMessage(faceOverlayUrl ? "Subjek dan area mata berhasil dideteksi di perangkat. Gerakan mata dapat mengikuti narasi tidur/kedip." : "Subjek berhasil dipisahkan. Wajah/mata tidak terdeteksi jelas; gerakan subjek tetap tersedia.");
    } catch (error) {
      if (backgroundUrl) URL.revokeObjectURL(backgroundUrl);
      if (foregroundUrl) URL.revokeObjectURL(foregroundUrl);
      if (faceOverlayUrl) URL.revokeObjectURL(faceOverlayUrl);
      setLayers(null);
      setMessage(error instanceof Error ? error.message : "Deteksi subjek gagal. Gerakan kamera tetap tersedia.");
    } finally {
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
        const zoom = plan.zoomFrom + (plan.zoomTo - plan.zoomFrom) * eased;
        const px = plan.xFrom + (plan.xTo - plan.xFrom) * eased;
        const py = plan.yFrom + (plan.yTo - plan.yFrom) * eased;
        const rect = createCoverRect(img.naturalWidth, img.naturalHeight, width, height, zoom);
        ctx.fillStyle = "#100b20";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(backgroundImage || img, rect.x + px, rect.y + py, rect.width, rect.height);
        if (backgroundImage && foregroundImage) {
          const phase = t * Math.PI * 2;
          let subjectX = 0;
          let subjectY = 0;
          let subjectScale = 1;
          if (plan.subjectMotion === "breathing") {
            subjectY = Math.sin(phase) * 2.5;
            subjectScale = 1 + (Math.sin(phase) + 1) * 0.006;
          } else if (plan.subjectMotion === "running") {
            subjectX = Math.sin(phase * 2) * 7;
            subjectY = -Math.abs(Math.sin(phase * 2)) * 4;
            subjectScale = 1 + Math.abs(Math.sin(phase * 2)) * 0.008;
          } else if (plan.subjectMotion === "falling") {
            subjectY = eased * 12;
          } else if (plan.subjectMotion === "impact") {
            subjectScale = 1 + (t < 0.22 ? Math.sin((t / 0.22) * Math.PI) * 0.035 : 0);
          } else {
            subjectY = Math.sin(phase) * 2;
            subjectScale = 1 + Math.sin(phase) * 0.004;
          }
          const subjectW = rect.width * subjectScale;
          const subjectH = rect.height * subjectScale;
          const subjectXPos = (width - subjectW) / 2 + px + subjectX;
          const subjectYPos = (height - subjectH) / 2 + py + subjectY;
          ctx.drawImage(foregroundImage, subjectXPos, subjectYPos, subjectW, subjectH);
          if (eyelidImage && plan.eyeAction !== "none") {
            ctx.globalAlpha = eyeClosureProgress(t, plan.eyeAction);
            ctx.drawImage(eyelidImage, subjectXPos, subjectYPos, subjectW, subjectH);
            ctx.globalAlpha = 1;
          }
        }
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
    <div className="free-motion-plan"><strong>{plan.label}</strong><p>{plan.description}</p><small>Durasi target: {plan.durationSec.toFixed(1)} detik · 720 × 1280 · 30 fps</small></div>
    <div className={"free-motion-preview" + (playing ? " is-playing" : "")} style={{ ["--motion-duration" as string]: plan.durationSec + "s", ["--motion-zoom-from" as string]: plan.zoomFrom, ["--motion-zoom-to" as string]: plan.zoomTo, ["--motion-x-from" as string]: plan.xFrom + "px", ["--motion-x-to" as string]: plan.xTo + "px", ["--motion-y-from" as string]: plan.yFrom + "px", ["--motion-y-to" as string]: plan.yTo + "px" } as React.CSSProperties}>
      <div className="free-motion-camera">
        <img className="free-motion-base" src={layers?.backgroundUrl || imageUrl} alt="Latar gambar untuk preview gerakan" />
        {layers && <img className={"free-motion-subject subject-" + plan.subjectMotion} src={layers.foregroundUrl} alt="Subjek yang dipisahkan otomatis" />}
        {layers?.faceOverlayUrl && plan.eyeAction !== "none" && <img className={"free-motion-eyelids eye-" + plan.eyeAction} src={layers.faceOverlayUrl} alt="Lapisan animasi kelopak mata" />}
      </div>
    </div>
    <div className="free-motion-actions">
      <button type="button" onClick={() => void detectAndSeparateSubject()} disabled={detecting || exporting}>{detecting ? "Mendeteksi subjek…" : layers ? "Deteksi ulang subjek" : "Deteksi & Pisahkan Subjek"}</button>
      <button type="button" onClick={() => setPlaying(value => !value)}>{playing ? "Jeda Preview" : "▶ Preview Gerakan"}</button>
      <button type="button" onClick={() => void exportWebM()} disabled={exporting || detecting}>{exporting ? "Merender " + progress + "%" : "Ekspor Video WebM"}</button>
    </div>
    {layers && <small className="free-motion-detected" role="status">Subjek terdeteksi · {Math.round(layers.subjectRatio * 100)}% area gambar · {layers.faceDetected ? "wajah dan mata terdeteksi" : "wajah tidak terdeteksi"} · pemrosesan lokal</small>}
    <p className="free-motion-disclaimer">AI lokal memisahkan subjek manusia dari latar dan, jika wajah terlihat jelas, membuat lapisan kelopak mata untuk animasi tidur/kedip. Gerakan mata masih berupa pendekatan visual 2D, bukan rekonstruksi anatomi sempurna. Jari dan objek non-manusia belum dianimasikan satu per satu. Latar dibuat lembut untuk menyamarkan area yang tertinggal. Gambar tidak diunggah ke layanan AI.</p>
    {message && <small className="free-motion-message" role="status">{message}</small>}
  </section>;
};
