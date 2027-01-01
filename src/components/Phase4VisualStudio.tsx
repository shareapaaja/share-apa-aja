import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FreeMotionStudio } from "./FreeMotionStudio";
import { buildHybridMotionPlan } from "../utils/hybridMotionBlueprint";
import { PIXEL_VERSE_VISUAL_STYLE, createShotStyleLock } from "../utils/visualStyleContract";

export type Phase4Shot = {
  shotId: string;
  durationSec: number;
  cameraMovement: string;
  composition: string;
  lighting: string;
  imagePrompt: string;
  videoPrompt: string;
  negativePrompt: string;
  narrationBeat?: string;
  beatIndex?: number;
  phase5Guidance?: { soundEvents?: Array<{ event: string; role?: string; priority?: string; intensity?: string; character?: string; timingHint?: string }>; soundAtmosphere?: string; musicDirection?: string; vfxDirection?: string; avoidSounds?: string[] };
  imageJobId?: string;
  imageUrl?: string;
  canvaAssetId?: string;
  storageAssetId?: string;
  imageStatus?: "ready" | "generating" | "queued" | "error";
  imageError?: string;
  imageSource?: "canva" | "manual_upload" | "pollinations";
  approvalStatus?: "pending" | "approved";
};
export type Phase4Scene = {
  sceneId: number;
  displayText: string;
  totalSceneDurationSec: number;
  emotion: string;
  role: string;
  status: "pending" | "generating" | "ready" | "error";
  errorMessage?: string;
  transitionToNext?: { type: string; durationSec: number };
  shots?: Phase4Shot[];
};
export type Phase4Project = {
  projectId: string;
  category: string;
  narrativeStyle: string;
  ideaTitle: string;
  visualMoodBoard: {
    aspectRatio: "9:16";
    colorPalette: string;
    lightingStyle: string;
    visualConsistencyRule: string;
    categoryDirection: string;
    narrativeStyleDirection: string;
  };
  scenes: Phase4Scene[];
};

type Props = {
  project: Phase4Project;
  busy?: boolean;
  onPatchShot: (sceneId: number, shotId: string, patch: Partial<Phase4Shot>) => void;
  onApproveShot: (sceneId: number, shot: Phase4Shot, manualFile?: File, onProgress?: (loaded: number, total: number) => void) => Promise<boolean>;
  onGenerateScene: (sceneId: number) => void;
  generatingSceneIds: number[];
  onImageLoadError?: (sceneId: number, shot: Phase4Shot) => void;
};

const COOLDOWN_MS = 45_000;
const COOLDOWN_KEY = "saa-pollinations-classic-next-allowed-at";
const MAX_IMAGE_BYTES = 25 * 1024 * 1024;

function readNextAllowedAt(): number {
  try { return Number(window.localStorage.getItem(COOLDOWN_KEY) || 0) || 0; } catch { return 0; }
}
function writeNextAllowedAt(value: number) {
  try { window.localStorage.setItem(COOLDOWN_KEY, String(value)); } catch { /* storage can be unavailable */ }
}
function shotKey(sceneId: number, shotId: string) { return String(sceneId) + ":" + shotId; }

export const Phase4VisualStudio: React.FC<Props> = ({ project, busy = false, onPatchShot, onApproveShot, onGenerateScene, generatingSceneIds, onImageLoadError }) => {
  const [activeSceneId, setActiveSceneId] = useState(project.scenes[0]?.sceneId || 1);
  const [activeShotId, setActiveShotId] = useState(project.scenes[0]?.shots?.[0]?.shotId || "");
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftPrompt, setDraftPrompt] = useState("");
  const [queueRunning, setQueueRunning] = useState(false);
  const [queueProgress, setQueueProgress] = useState({ done: 0, total: 0, failed: 0 });
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [savingKeys, setSavingKeys] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<Record<string, { loaded: number; total: number; phase: "uploading" | "saving" }>>({});
  const [notice, setNotice] = useState("");
  const [localPreviewUrls, setLocalPreviewUrls] = useState<Record<string, string>>({});
  const [previewLoadingKeys, setPreviewLoadingKeys] = useState<string[]>([]);
  const [previewRefreshVersions, setPreviewRefreshVersions] = useState<Record<string, number>>({});
  const previewRefreshTimersRef = useRef<Map<string, number>>(new Map());
  const cancelQueueRef = useRef(false);
  const manualFilesRef = useRef<Map<string, File>>(new Map());
  const objectUrlsRef = useRef<Map<string, string>>(new Map());

  const allShots = useMemo(() => project.scenes.flatMap(scene => (scene.shots || []).map(shot => ({ scene, shot }))), [project.scenes]);
  const approvedCount = allShots.filter(item => item.shot.approvalStatus === "approved" && item.shot.storageAssetId).length;
  const readyCount = allShots.filter(item => Boolean(item.shot.imageUrl)).length;
  const activeScene = project.scenes.find(scene => scene.sceneId === activeSceneId) || project.scenes[0] || null;
  const activeShot = activeScene?.shots?.find(shot => shot.shotId === activeShotId) || activeScene?.shots?.[0] || null;
  const activeKey = activeScene && activeShot ? shotKey(activeScene.sceneId, activeShot.shotId) : "";

  useEffect(() => {
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((readNextAllowedAt() - Date.now()) / 1000));
      setCooldownRemaining(remaining);
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!project.scenes.some(scene => scene.sceneId === activeSceneId)) {
      const first = project.scenes[0];
      setActiveSceneId(first?.sceneId || 1);
      setActiveShotId(first?.shots?.[0]?.shotId || "");
    }
  }, [project.scenes, activeSceneId]);

  useEffect(() => () => {
    objectUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    objectUrlsRef.current.clear();
    previewRefreshTimersRef.current.forEach(timer => window.clearTimeout(timer));
    previewRefreshTimersRef.current.clear();
  }, []);

  const setShotStatus = useCallback((sceneId: number, shotId: string, patch: Partial<Phase4Shot>) => {
    onPatchShot(sceneId, shotId, patch);
  }, [onPatchShot]);

  const makePrompt = useCallback((scene: Phase4Scene, shot: Phase4Shot) => [
    "Create one cinematic still image for a short-form educational video. Single frame only; no collage, storyboard, panels, captions, text, logos, or watermark.",
    "Vertical portrait composition, 9:16.",
    "GLOBAL STYLE PRESET — ANIMATION-READY CINEMATIC 2D (LOCKED): clean 2D character illustration, consistent medium-weight outlines, clean layered cel-shading, readable anatomy and silhouettes, symmetrical visible eyes, grouped hair shapes, clearly separated limbs and joints when relevant, magenta pink and deep purple identity, subtle comic halftone accents only. Design every image for safe 2D animation; avoid excessive micro-detail around eyes, joints and moving parts. Preserve the full composition and avoid unnecessary face close-ups. Never switch to photorealism, 3D, watercolor, distressed ink or noisy pixel texture.",
    "PROJECT VISUAL IDENTITY: " + project.visualMoodBoard.visualConsistencyRule,
    "COLOR PALETTE: " + project.visualMoodBoard.colorPalette,
    "LIGHTING STYLE: " + project.visualMoodBoard.lightingStyle,
    "CATEGORY DIRECTION: " + project.visualMoodBoard.categoryDirection,
    "NARRATIVE STYLE: " + project.visualMoodBoard.narrativeStyleDirection,
    "SCENE CONTEXT: " + scene.displayText,
    "SHOT COMPOSITION: " + shot.composition,
    "CAMERA DIRECTION: " + shot.cameraMovement,
    "LIGHTING: " + shot.lighting,
    "IMAGE INSTRUCTION: " + shot.imagePrompt,
    "AVOID: " + shot.negativePrompt,
    "Keep character identity, wardrobe, environment, and visual continuity consistent."
  ].join("\n\n"), [project.visualMoodBoard]);

  async function generateOne(scene: Phase4Scene, shot: Phase4Shot): Promise<boolean> {
    const remaining = Math.max(0, readNextAllowedAt() - Date.now());
    if (remaining > 0) {
      setNotice("Batas gratis Pollinations masih aktif. Tunggu " + Math.ceil(remaining / 1000) + " detik atau gunakan upload manual.");
      return false;
    }
    const key = shotKey(scene.sceneId, shot.shotId);
    const previousUrl = objectUrlsRef.current.get(key);
    if (previousUrl) { URL.revokeObjectURL(previousUrl); objectUrlsRef.current.delete(key); }
    manualFilesRef.current.delete(key);
    setShotStatus(scene.sceneId, shot.shotId, { imageStatus: "generating", imageUrl: undefined, imageError: undefined, approvalStatus: "pending" });
    const requestCooldownUntil = Date.now() + COOLDOWN_MS;
    writeNextAllowedAt(requestCooldownUntil);
    setNotice("Meminta gambar untuk Scene " + scene.sceneId + " · Shot " + shot.shotId + " langsung dari browser…");
    const seed = Math.floor(Math.random() * 1_000_000_000);
    const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(makePrompt(scene, shot)) +
      "?width=432&height=768&seed=" + seed;
    try {
      const response = await fetch(url, { method: "GET", mode: "cors", cache: "no-store" });
      if (!response.ok) {
        const retryHeader = Number(response.headers.get("Retry-After") || 0);
        const retryMs = Math.max(COOLDOWN_MS, retryHeader > 0 ? retryHeader * 1000 : 0);
        if (response.status === 402 || response.status === 429) {
          const until = Date.now() + retryMs;
          writeNextAllowedAt(until);
          const detail = await response.text().catch(() => "");
          throw new Error("Batas gratis Pollinations tercapai. Coba lagi dalam " + Math.ceil(retryMs / 1000) + " detik. " + detail.slice(0, 140));
        }
        throw new Error("Pollinations gagal merespons (HTTP " + response.status + ").");
      }
      const contentType = (response.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      if (!contentType.startsWith("image/")) throw new Error("Respons Pollinations bukan file gambar (" + (contentType || "tipe tidak diketahui") + ").");
      const blob = await response.blob();
      if (!blob.size || blob.size > MAX_IMAGE_BYTES) throw new Error("Gambar kosong atau melebihi batas 25 MB.");
      // Display the exact bytes already fetched instead of making a second request to the provider URL.
      // Pollinations URLs can fail when reloaded by <img> even after the CORS fetch above succeeded.
      const previewUrl = URL.createObjectURL(blob);
      const key = shotKey(scene.sceneId, shot.shotId);
      const previousUrl = objectUrlsRef.current.get(key);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      objectUrlsRef.current.set(key, previewUrl);
      const extension = contentType === "image/jpeg" ? "jpg" : contentType === "image/webp" ? "webp" : "png";
      manualFilesRef.current.set(key, new File([blob], "VISUAL_" + shot.shotId + "." + extension, { type: contentType }));
      setShotStatus(scene.sceneId, shot.shotId, { imageUrl: previewUrl, imageSource: "pollinations", imageStatus: "ready", imageError: undefined, storageAssetId: undefined, approvalStatus: "pending", imageJobId: undefined, canvaAssetId: undefined });
      setNotice("Gambar Shot " + shot.shotId + " berhasil dimuat dan siap ditinjau. Setujui untuk menyimpannya ke Supabase.");
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gagal membuat gambar.";
      setShotStatus(scene.sceneId, shot.shotId, { imageStatus: "error", imageError: message });
      setNotice(message);
      return false;
    }
  }

  async function generateSingle() {
    if (!activeScene || !activeShot || queueRunning || busy || savingKeys.length) return;
    if (cooldownRemaining > 0) {
      setNotice("Tunggu " + cooldownRemaining + " detik sebelum permintaan gambar berikutnya.");
      return;
    }
    await generateOne(activeScene, activeShot);
  }

  async function runQueue() {
    if (queueRunning || busy || !allShots.length) return;
    const targets = allShots.filter(item => !item.shot.imageUrl || item.shot.imageStatus === "error");
    if (!targets.length) { setNotice("Semua shot sudah memiliki gambar. Lakukan kurasi atau regenerate shot tertentu."); return; }
    cancelQueueRef.current = false;
    setQueueRunning(true);
    setQueueProgress({ done: 0, total: targets.length, failed: 0 });
    targets.forEach(item => setShotStatus(item.scene.sceneId, item.shot.shotId, { imageStatus: "queued", imageError: undefined }));
    let done = 0;
    let failed = 0;
    try {
      for (let i = 0; i < targets.length; i += 1) {
        if (cancelQueueRef.current) break;
        const item = targets[i];
        const waitUntil = readNextAllowedAt();
        while (Date.now() < waitUntil && !cancelQueueRef.current) {
          setCooldownRemaining(Math.ceil((waitUntil - Date.now()) / 1000));
          await new Promise(resolve => window.setTimeout(resolve, 500));
        }
        if (cancelQueueRef.current) break;
        const ok = await generateOne(item.scene, item.shot);
        done += 1;
        if (!ok) failed += 1;
        setQueueProgress({ done, total: targets.length, failed });
        if (!ok && readNextAllowedAt() <= Date.now()) {
          // A transient provider failure does not trigger an automatic rapid retry.
          setShotStatus(item.scene.sceneId, item.shot.shotId, { imageStatus: "error" });
        }
      }
      setNotice(cancelQueueRef.current
        ? "Antrean dihentikan. Gambar yang sudah selesai tetap tersedia untuk ditinjau."
        : failed
          ? done + "/" + targets.length + " shot diproses; " + failed + " gagal. Shot gagal dapat dicoba ulang satuan."
          : "Antrean selesai. Periksa gambar satu per satu lalu setujui yang ingin disimpan.");
    } finally {
      setQueueRunning(false);
      setCooldownRemaining(Math.max(0, Math.ceil((readNextAllowedAt() - Date.now()) / 1000)));
    }
  }

  function stopQueue() {
    cancelQueueRef.current = true;
    setNotice("Antrean akan berhenti setelah permintaan gambar yang sedang berjalan selesai.");
  }

  async function handleManualFile(file: File | undefined) {
    if (!activeScene || !activeShot || !file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setNotice("Format gambar harus PNG, JPG, atau WEBP."); return; }
    if (!file.size || file.size > MAX_IMAGE_BYTES) { setNotice("Ukuran gambar maksimal 25 MB."); return; }

    const sceneId = activeScene.sceneId;
    const shotId = activeShot.shotId;
    const key = shotKey(sceneId, shotId);
    const oldUrl = objectUrlsRef.current.get(key);
    if (oldUrl) URL.revokeObjectURL(oldUrl);

    const preview = URL.createObjectURL(file);
    objectUrlsRef.current.set(key, preview);
    manualFilesRef.current.set(key, file);
    setPreviewLoadingKeys(current => current.includes(key) ? current : [...current, key]);
    setNotice("Membaca dan menyiapkan gambar dari galeri HP…");

    try {
      // Decode the actual local file before exposing it as a ready preview.
      // A fixed delay alone cannot prove that the browser has decoded the image.
      const probe = new Image();
      // Use the browser's load event as the compatibility signal. Some mobile
      // browsers reject image.decode() even when the image can be displayed.
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const finish = (error?: Error) => {
          if (settled) return;
          settled = true;
          if (error) reject(error);
          else resolve();
        };
        probe.onload = () => {
          if (probe.naturalWidth > 0 && probe.naturalHeight > 0) finish();
          else finish(new Error("Browser tidak berhasil membaca dimensi gambar. Coba pilih file JPG, PNG, atau WEBP lain."));
        };
        probe.onerror = () => finish(new Error("Browser tidak berhasil membaca file gambar. Coba pilih JPG, PNG, atau WEBP lain."));
        probe.src = preview;
        if (probe.complete) {
          if (probe.naturalWidth > 0 && probe.naturalHeight > 0) finish();
          else finish(new Error("Browser tidak berhasil membaca file gambar. Coba pilih JPG, PNG, atau WEBP lain."));
        }
      });

      // Keep the requested 5-second settling window, then remount the preview
      // only after the browser confirms the image bytes are decodable.
      await new Promise(resolve => window.setTimeout(resolve, 5000));
      if (manualFilesRef.current.get(key) !== file) return;

      setLocalPreviewUrls(current => ({ ...current, [key]: preview }));
      setPreviewRefreshVersions(current => ({ ...current, [key]: (current[key] || 0) + 1 }));
      setShotStatus(sceneId, shotId, {
        imageUrl: preview, imageSource: "manual_upload", imageStatus: "ready",
        imageError: undefined, storageAssetId: undefined, approvalStatus: "pending",
        imageJobId: undefined, canvaAssetId: undefined
      });
      setNotice("Gambar berhasil dibaca dan siap tampil di preview. Upload ke Supabase hanya dilakukan setelah Anda menekan Upload & Simpan Gambar.");
    } catch (error) {
      if (manualFilesRef.current.get(key) === file) {
        manualFilesRef.current.delete(key);
        objectUrlsRef.current.delete(key);
        URL.revokeObjectURL(preview);
        setPreviewLoadingKeys(current => current.filter(item => item !== key));
        setNotice(error instanceof Error ? error.message : "Gagal membaca gambar dari galeri.");
      }
    } finally {
      setPreviewLoadingKeys(current => current.filter(item => item !== key));
    }
  }

  function savePrompt() {
    if (!activeScene || !activeShot || !draftPrompt.trim()) return;
    setShotStatus(activeScene.sceneId, activeShot.shotId, { imagePrompt: draftPrompt.trim(), approvalStatus: "pending" });
    setEditingKey(null);
    setNotice("Prompt Shot " + activeShot.shotId + " diperbarui. Generate ulang hanya jika ingin mengganti gambar.");
  }

  async function approveOne(scene: Phase4Scene, shot: Phase4Shot) {
    const key = shotKey(scene.sceneId, shot.shotId);
    if (!shot.imageUrl || shot.storageAssetId || savingKeys.includes(key)) return;
    setSavingKeys(current => [...current, key]);
    setNotice("Menyimpan gambar yang disetujui ke Supabase Storage…");
    try {
      setUploadProgress(current => ({ ...current, [key]: { loaded: 0, total: manualFilesRef.current.get(key)?.size || 1, phase: "uploading" } }));
      const ok = await onApproveShot(scene.sceneId, shot, manualFilesRef.current.get(key), (loaded, total) => setUploadProgress(current => ({ ...current, [key]: { loaded, total, phase: "uploading" } })));
      if (ok) {
        setUploadProgress(current => ({ ...current, [key]: { loaded: current[key]?.total || 1, total: current[key]?.total || 1, phase: "saving" } }));
        manualFilesRef.current.delete(key);
        const localUrl = objectUrlsRef.current.get(key);
        if (localUrl) { URL.revokeObjectURL(localUrl); objectUrlsRef.current.delete(key); }
        setLocalPreviewUrls(current => { const next = { ...current }; delete next[key]; return next; });
        const pendingTimer = previewRefreshTimersRef.current.get(key);
        if (pendingTimer) window.clearTimeout(pendingTimer);
        previewRefreshTimersRef.current.delete(key);
        setPreviewLoadingKeys(current => current.filter(item => item !== key));
        setNotice("Shot " + shot.shotId + " berhasil disimpan dan dikonfirmasi oleh server Supabase.");
      } else {
        setNotice("Upload belum berhasil. Baca pesan error pada shot ini sebelum mencoba lagi.");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload gambar gagal karena kesalahan yang tidak diketahui.";
      setShotStatus(scene.sceneId, shot.shotId, { imageStatus: "error", imageError: message });
      setNotice(message);
    } finally {
      setSavingKeys(current => current.filter(value => value !== key));
      setUploadProgress(current => { const next = { ...current }; delete next[key]; return next; });
    }
  }

  function buildShotJson(scene: Phase4Scene, shot: Phase4Shot) {
    return {
      schema: "share-apa-aja.visual-shot.v2",
      project: { projectId: project.projectId, title: project.ideaTitle, category: project.category, narrativeStyle: project.narrativeStyle, visualIdentity: project.visualMoodBoard, visualStyle: PIXEL_VERSE_VISUAL_STYLE },
      scene: { sceneId: scene.sceneId, displayText: scene.displayText, durationSec: scene.totalSceneDurationSec, emotion: scene.emotion, role: scene.role, transitionToNext: scene.transitionToNext || null },
      shot: { ...shot, imageUrl: shot.storageAssetId ? shot.imageUrl : undefined },
      styleLock: createShotStyleLock(),
      motionBlueprint: buildHybridMotionPlan({ narration: shot.narrationBeat || scene.displayText, narrationBeat: shot.narrationBeat || scene.displayText, imagePrompt: shot.imagePrompt, videoPrompt: shot.videoPrompt, durationSec: shot.durationSec }),
      narrativeSync: { sourceSceneId: scene.sceneId, sourceShotId: shot.shotId, narrationBeat: shot.narrationBeat || scene.displayText, beatIndex: shot.beatIndex || 1, timingBasis: "estimated_from_narration_beat" },
      visualStyle: PIXEL_VERSE_VISUAL_STYLE,
      renderInstructions: { aspectRatio: "9:16", resolution: "432x768 (Pollinations Classic maximum area)", keepVisualConsistency: true, noTextOrLogos: true, animationFirst: true, preserveComposition: true, preserveSharpness: true, motionProfile: buildHybridMotionPlan({ narration: shot.narrationBeat || scene.displayText, narrationBeat: shot.narrationBeat || scene.displayText, imagePrompt: shot.imagePrompt, videoPrompt: shot.videoPrompt, durationSec: shot.durationSec }).motionProfile }
    };
  }

  async function copyShotJson(scene: Phase4Scene, shot: Phase4Shot) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(buildShotJson(scene, shot), null, 2));
      setNotice("JSON lengkap Shot " + shot.shotId + " berhasil disalin.");
    } catch {
      setNotice("Clipboard tidak tersedia. Buka JSON Shot " + shot.shotId + " lalu salin manual.");
    }
  }

  async function approveAll() {
    const pending = allShots.filter(item => item.shot.imageUrl && !item.shot.storageAssetId);
    if (!pending.length) return;
    for (const item of pending) await approveOne(item.scene, item.shot);
  }

  return <section className="phase4-studio">
    <header className="phase4-studio-header">
      <div><span className="phase4-kicker">FASE 4 · GALERI & KURASI VISUAL · 0 NEURONS</span>
        <h2>Studio Gambar per Shot</h2>
        <p>Antrean satu gambar setiap 45 detik per IP publik (berbagi batas dengan perangkat lain pada IP yang sama). Gambar hanya masuk Supabase setelah disetujui. Pollinations Classic dapat menambahkan wordmark; prompt tidak bisa menghapusnya.</p>
        <div className="phase4-style-lock"><strong>✦ GLOBAL STYLE LOCK · PIXEL-VERSE HYBRID</strong><span>Magenta & deep purple · thick black ink · Ben-Day halftone · crisp cel-shading · retro pixel texture · restrained cinematic motion</span><small>Aktif untuk blueprint AI dan prompt gambar semua scene/shot. Konten edukasi, anatomi, dan detail faktual tetap harus akurat.</small></div>
        <div className="phase4-stats"><b>{readyCount}/{allShots.length} siap review</b><b>{approvedCount}/{allShots.length} tersimpan & disetujui</b></div>
      </div>
      <div className="phase4-queue-controls">
        {!queueRunning ? <button type="button" className="phase4-primary" onClick={() => void runQueue()} disabled={busy || !allShots.length || cooldownRemaining > 0}>
          {cooldownRemaining > 0 ? "Jeda " + cooldownRemaining + " detik" : "Generate Semua Shot"}
        </button> : <button type="button" className="phase4-stop" onClick={stopQueue}>Hentikan Antrean</button>}
        {queueRunning && <span className="phase4-countdown">Progres {queueProgress.done}/{queueProgress.total} · {queueProgress.failed} gagal</span>}
        {cooldownRemaining > 0 && <span className="phase4-countdown">Permintaan berikutnya dalam {cooldownRemaining}s</span>}
      </div>
    </header>
    <nav className="phase4-scene-tabs" aria-label="Navigasi scene">
      {project.scenes.map(scene => <button type="button" key={scene.sceneId} className={activeScene?.sceneId === scene.sceneId ? "active" : ""} onClick={() => { setActiveSceneId(scene.sceneId); setActiveShotId(scene.shots?.[0]?.shotId || ""); }}>
        Scene {String(scene.sceneId).padStart(2, "0")} <span>{(scene.shots || []).filter(shot => shot.storageAssetId).length}/{(scene.shots || []).length}</span>
      </button>)}
    </nav>
    <div className="phase4-studio-layout">
      <div className="phase4-shot-list">
        {activeScene?.shots?.map(shot => <button type="button" key={shot.shotId} className={"phase4-shot-tab" + (activeShot?.shotId === shot.shotId ? " active" : "")} onClick={() => setActiveShotId(shot.shotId)}>
          <strong>SHOT {shot.shotId}</strong><span>{shot.storageAssetId ? "✓ Disetujui" : shot.imageUrl ? "Siap review" : shot.imageStatus === "queued" ? "Antrean" : shot.imageStatus === "generating" ? "Membuat…" : shot.imageStatus === "error" ? "Gagal" : "Kosong"}</span>
        </button>)}
      </div>
      {activeScene && !activeShot ? <article className="phase4-shot-editor" aria-busy={savingKeys.includes(activeKey)}>
        <div className="phase4-shot-heading"><div><span>SCENE {activeScene.sceneId} · {activeScene.emotion}</span><h3>Blueprint Visual</h3></div><span>{activeScene.totalSceneDurationSec.toFixed(2)} detik audio</span></div>
        <p className="phase4-shot-meta">Scene ini belum memiliki JSON shot. Buat blueprint terlebih dahulu agar daftar shot dan generator gambar tersedia.</p>
        {activeScene.errorMessage && <div className="phase4-error">{activeScene.errorMessage}</div>}
        <button type="button" className="phase4-primary" onClick={() => onGenerateScene(activeScene.sceneId)} disabled={busy || generatingSceneIds.includes(activeScene.sceneId)}>
          {generatingSceneIds.includes(activeScene.sceneId) ? "Menyusun blueprint scene…" : activeScene.status === "error" ? "Coba Ulang Blueprint Scene " + activeScene.sceneId : "Generate Blueprint Scene " + activeScene.sceneId}
        </button>
      </article> : activeScene && activeShot ? <article className="phase4-shot-editor">
        <div className="phase4-shot-heading"><div><span>SCENE {activeScene.sceneId} · {activeScene.emotion}</span><h3>SHOT {activeShot.shotId}</h3></div><span>{activeShot.durationSec.toFixed(2)} detik · {activeShot.cameraMovement}</span></div>
        <div className="phase4-preview">
          {previewLoadingKeys.includes(activeKey) && <div className="phase4-preview-loading" role="status" aria-live="polite"><span className="phase4-preview-spinner" /><strong>Memuat preview gambar…</strong><small>Menyiapkan tampilan gambar yang baru dipilih (5 detik)</small></div>}
          {((localPreviewUrls[activeKey] || activeShot.imageUrl)) ? <img key={activeKey + ":" + (localPreviewUrls[activeKey] || activeShot.imageUrl) + ":" + (previewRefreshVersions[activeKey] || 0)} src={localPreviewUrls[activeKey] || activeShot.imageUrl} alt={"Preview Shot " + activeShot.shotId} onError={() => onImageLoadError?.(activeScene.sceneId, activeShot)} /> :
            <div className="phase4-empty">{activeShot.imageStatus === "generating" ? "Sedang membuat gambar…" : activeShot.imageStatus === "queued" ? "Menunggu antrean…" : "Belum ada gambar untuk shot ini."}</div>}
          {activeShot.storageAssetId && <span className="phase4-approved-ribbon">✓ TERSIMPAN & DISETUJUI</span>}
        </div>
        {(localPreviewUrls[activeKey] || activeShot.imageUrl) && <FreeMotionStudio
          imageUrl={localPreviewUrls[activeKey] || activeShot.imageUrl || ""}
          durationSec={activeShot.durationSec}
          narration={activeShot.narrationBeat || activeScene.displayText}
          imagePrompt={activeShot.imagePrompt}
          videoPrompt={activeShot.videoPrompt}
        />}
        {activeShot.imageError && <div className="phase4-error">{activeShot.imageError}</div>}
        <div className="phase4-prompt-editor">
          <label>IMAGE PROMPT {editingKey === activeKey ? "(EDIT)" : ""}
            {editingKey === activeKey ? <textarea rows={5} value={draftPrompt} onChange={event => setDraftPrompt(event.target.value)} /> : <p>{activeShot.imagePrompt}</p>}
          </label>
          {editingKey === activeKey ? <div className="phase4-actions"><button type="button" onClick={savePrompt}>Simpan Prompt</button><button type="button" onClick={() => setEditingKey(null)}>Batal</button></div> :
            <button type="button" className="phase4-secondary" onClick={() => { setDraftPrompt(activeShot.imagePrompt); setEditingKey(activeKey); }}>✎ Edit Prompt</button>}
        </div>
        <div className="phase4-shot-meta"><span>Komposisi: {activeShot.composition}</span><span>Pencahayaan: {activeShot.lighting}</span><span>Negative: {activeShot.negativePrompt}</span></div>
        <div className="phase4-actions phase4-main-actions">
          <button type="button" className="phase4-primary" onClick={() => void generateSingle()} disabled={busy || queueRunning || cooldownRemaining > 0 || savingKeys.length > 0 || Boolean(activeShot.storageAssetId)}>
            {activeShot.imageUrl ? "↻ Regenerate Shot Ini" : "⚡ Generate Shot Ini"}
          </button>
          <label className="phase4-upload">⬆ Pilih Gambar<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy || queueRunning || Boolean(activeShot.storageAssetId)} onChange={event => { handleManualFile(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} /></label>
          {activeShot.imageUrl && !activeShot.storageAssetId && <button type="button" className="phase4-approve" onClick={() => void approveOne(activeScene, activeShot)} disabled={busy || savingKeys.includes(activeKey)}>
            {savingKeys.includes(activeKey) ? "Mengunggah gambar…" : manualFilesRef.current.has(activeKey) ? "⬆ Upload & Simpan Gambar" : "✓ Setujui & Simpan Shot Ini"}
          </button>}
          {savingKeys.includes(activeKey) && <div className="phase4-upload-progress" role="status" aria-live="polite">
            <div className="phase4-upload-progress-heading"><strong>{uploadProgress[activeKey]?.phase === "saving" ? "Menyimpan & memverifikasi di Supabase…" : "Mengunggah gambar ke server…"}</strong><b>{uploadProgress[activeKey]?.phase === "saving" ? "100%" : Math.round(((uploadProgress[activeKey]?.loaded || 0) / Math.max(1, uploadProgress[activeKey]?.total || 1)) * 100) + "%"}</b></div>
            <div className="phase4-upload-progress-track"><span style={{ width: (uploadProgress[activeKey]?.phase === "saving" ? 100 : Math.min(100, Math.round(((uploadProgress[activeKey]?.loaded || 0) / Math.max(1, uploadProgress[activeKey]?.total || 1)) * 100))) + "%" }} /></div>
            <small>{uploadProgress[activeKey]?.phase === "saving" ? "Transfer selesai. Menunggu konfirmasi penyimpanan server; jangan tutup halaman." : ((uploadProgress[activeKey]?.loaded || 0) / 1024 / 1024).toFixed(2) + " / " + ((uploadProgress[activeKey]?.total || 0) / 1024 / 1024).toFixed(2) + " MB · Jangan tutup halaman."}</small>
          </div>}
        </div>
        {activeShot.storageAssetId && <p className="phase4-saved-note">Aset tersimpan di Supabase · ID {activeShot.storageAssetId}</p>}
        <details className="phase4-json"><summary>JSON lengkap Shot {activeShot.shotId}</summary>
          <button type="button" className="phase4-secondary" onClick={() => void copyShotJson(activeScene, activeShot)}>📋 Salin JSON lengkap</button>
          <pre>{JSON.stringify(buildShotJson(activeScene, activeShot), null, 2)}</pre>
        </details>
      </article> : <div className="phase4-empty">Pilih scene dan shot untuk memulai.</div>}
    </div>
    <footer className="phase4-approval-bar">
      <div><strong>{approvedCount}/{allShots.length} shot disetujui & tersimpan</strong><small>{readyCount} gambar tersedia untuk kurasi. Upload manual juga menunggu persetujuan sebelum diarsipkan.</small></div>
      <button type="button" className="phase4-approve-all" onClick={() => void approveAll()} disabled={busy || queueRunning || !allShots.some(item => item.shot.imageUrl && !item.shot.storageAssetId) || savingKeys.length > 0}>Setujui & Simpan Semua Gambar Siap</button>
    </footer>
    {notice && <div className="phase4-notice" role="status">{notice}</div>}
  </section>;
};
