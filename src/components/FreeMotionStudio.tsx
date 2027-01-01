import React, { useEffect, useMemo, useRef, useState } from "react";

type Props = {
  imageUrl: string;
  durationSec: number;
  narration: string;
  imagePrompt: string;
  videoPrompt: string;
};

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
};

function inferMotion(narration: string, imagePrompt: string, videoPrompt: string, durationSec: number): MotionPlan {
  const text = (narration + " " + imagePrompt + " " + videoPrompt).toLowerCase();
  const duration = Math.max(2, Math.min(12, Number.isFinite(durationSec) ? durationSec : 5));
  if (/tidur|terlelap|memejamkan|mata tertutup|sleep|sleeping|eyes closed/.test(text)) {
    return { label: "Tenang · menuju tidur", description: "Kamera bergerak perlahan mendekat dengan gerak lembut untuk memberi kesan mengantuk. Area mata belum dimanipulasi secara terpisah.", zoomFrom: 1.02, zoomTo: 1.12, xFrom: 0, xTo: 0, yFrom: 0, yTo: 1.2, durationSec: duration };
  }
  if (/berlari|lari|mengejar|run|running|chase/.test(text)) {
    return { label: "Enerjik · gerak maju", description: "Gerak kamera maju dengan sedikit pergeseran untuk memberi energi pada aksi.", zoomFrom: 1.08, zoomTo: 1.18, xFrom: -1.5, xTo: 1.5, yFrom: 0, yTo: 0, durationSec: duration };
  }
  if (/jatuh|terjun|drop|falling/.test(text)) {
    return { label: "Dramatis · jatuh", description: "Kamera bergerak turun perlahan untuk menekankan arah kejadian.", zoomFrom: 1.08, zoomTo: 1.16, xFrom: 0, xTo: 0, yFrom: -1.5, yTo: 2, durationSec: duration };
  }
  if (/meledak|ledakan|impact|tabrakan|explode/.test(text)) {
    return { label: "Dramatis · impact", description: "Dorongan zoom singkat memberi penekanan pada momen penting.", zoomFrom: 1, zoomTo: 1.2, xFrom: 0, xTo: 0, yFrom: 0, yTo: 0, durationSec: duration };
  }
  return { label: "Sinematik · fokus cerita", description: "Gerak kamera perlahan mengikuti fokus visual shot, tanpa mengubah identitas atau bentuk objek.", zoomFrom: 1.04, zoomTo: 1.14, xFrom: -0.8, xTo: 0.8, yFrom: 0.4, yTo: -0.4, durationSec: duration };
}

export const FreeMotionStudio: React.FC<Props> = ({ imageUrl, durationSec, narration, imagePrompt, videoPrompt }) => {
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const imageRef = useRef<HTMLImageElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const plan = useMemo(() => inferMotion(narration, imagePrompt, videoPrompt, durationSec), [narration, imagePrompt, videoPrompt, durationSec]);

  useEffect(() => {
    setPlaying(false);
    setProgress(0);
    setMessage("");
  }, [imageUrl]);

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
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = imageUrl;
      await new Promise<void>((resolve, reject) => {
        if (img.complete && img.naturalWidth) resolve();
        else {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("Gambar tidak dapat dibaca untuk ekspor. Pastikan aset mengizinkan akses lintas origin."));
        }
      });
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
        const sourceRatio = img.naturalWidth / img.naturalHeight;
        const targetRatio = width / height;
        let drawW = width, drawH = height;
        if (sourceRatio > targetRatio) drawW = height * sourceRatio;
        else drawH = width / sourceRatio;
        drawW *= zoom;
        drawH *= zoom;
        ctx.fillStyle = "#100b20";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, (width - drawW) / 2 + px, (height - drawH) / 2 + py, drawW, drawH);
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
      <div><span>FREE MOTION ENGINE · BROWSER RENDER</span><h4>Gerakkan Gambar</h4></div>
      <span className="free-motion-free">Tanpa kredit API</span>
    </div>
    <div className="free-motion-plan"><strong>{plan.label}</strong><p>{plan.description}</p><small>Durasi target: {plan.durationSec.toFixed(1)} detik · 720 × 1280 · 30 fps</small></div>
    <div ref={previewRef} className={"free-motion-preview" + (playing ? " is-playing" : "")} style={{ ["--motion-duration" as string]: plan.durationSec + "s", ["--motion-zoom-from" as string]: plan.zoomFrom, ["--motion-zoom-to" as string]: plan.zoomTo, ["--motion-x-from" as string]: plan.xFrom + "px", ["--motion-x-to" as string]: plan.xTo + "px", ["--motion-y-from" as string]: plan.yFrom + "px", ["--motion-y-to" as string]: plan.yTo + "px" } as React.CSSProperties}>
      <img ref={imageRef} src={imageUrl} alt="Gambar sumber untuk preview animasi" />
    </div>
    <div className="free-motion-actions">
      <button type="button" onClick={() => setPlaying(value => !value)}>{playing ? "Jeda Preview" : "▶ Preview Gerakan"}</button>
      <button type="button" onClick={() => void exportWebM()} disabled={exporting}>{exporting ? "Merender " + progress + "%" : "Ekspor Video WebM"}</button>
    </div>
    <p className="free-motion-disclaimer">Tahap awal ini menganimasikan kamera dan keseluruhan gambar. Deteksi/pemisahan objek (misalnya mata, tangan, atau bagian tubuh) belum aktif; sistem tidak akan berpura-pura mengubah bagian tersebut. Tahap segmentasi otomatis akan ditambahkan setelah jalur mask dan compositing tervalidasi.</p>
    {message && <small className="free-motion-message" role="status">{message}</small>}
  </section>;
};
