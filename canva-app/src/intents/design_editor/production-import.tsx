import { useEffect, useMemo, useState } from "react";
import { auth } from "@canva/user";
import { upload, type ImageRef, type VideoRef, type AudioRef } from "@canva/asset";
import { addPage, addAudioTrack, getCurrentPageMetadata } from "@canva/design";
import { useFeatureSupport } from "@canva/app-hooks";
import { CanvaImportPanel } from "../../components/CanvaImportPanel";

type ProductionSummary = { productionId: string; assetCount: number; latestAssetAt: string };
type SignedAsset = {
  id: string;
  productionId: string;
  sceneId: string | null;
  shotId: string | null;
  assetType: string;
  originalFilename: string;
  mimeType: string;
  durationMs: number | null;
  metadata?: Record<string, unknown>;
  cueIndex?: number;
  libraryAssetId?: string | null;
  signedUrl: string;
  expiresAt: string;
};
type AssetPayload = { productions?: ProductionSummary[]; assets?: SignedAsset[]; error?: string };
type VisualState = {
  imageRef?: string;
  videoRef?: string;
  vfxImageRef?: string;
  imageUpload?: "pending" | "uploading" | "uploaded" | "unknown";
  videoUpload?: "pending" | "uploading" | "uploaded" | "unknown";
  vfxImageUpload?: "pending" | "uploading" | "uploaded" | "unknown";
  vfxAssets?: Record<string, { ref: string; mediaType: "image" | "video"; status: "uploading" | "uploaded" | "unknown" }>;
  pageStatus?: "pending" | "creating" | "created" | "unknown";
  error?: string;
};
type ImportLedger = {
  productionId: string;
  mixAssetId?: string;
  visualFingerprint?: string;
  visual: Record<string, VisualState>;
  audioRef?: string;
  audioUpload?: "pending" | "uploading" | "uploaded" | "unknown";
  audioAdd?: "pending" | "adding" | "added" | "unknown" | "unsupported";
  updatedAt: string;
};
type ShotGroup = { key: string; sceneId: string; shotId: string; image?: SignedAsset; vfx: SignedAsset[] };

const API_BASE = "https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev";
const LEDGER_PREFIX = "sas.canva.production-import.v1:";

function ledgerKey(id: string) { return LEDGER_PREFIX + id; }
function readLedger(id: string, mixAssetId: string, visualFingerprint: string): ImportLedger {
  const value = localStorage.getItem(ledgerKey(id));
  if (!value) return { productionId: id, mixAssetId, visualFingerprint, visual: {}, audioAdd: "pending", updatedAt: new Date().toISOString() };
  let parsed: ImportLedger;
  try { parsed = JSON.parse(value) as ImportLedger; }
  catch {
    throw new Error("Ledger Canva rusak dan tidak dapat dibaca. Import dihentikan agar aset atau halaman tidak terduplikasi.");
  }
  if (!parsed || parsed.productionId !== id || !parsed.visual ||
      typeof parsed.visual !== "object" || Array.isArray(parsed.visual) ||
      typeof parsed.updatedAt !== "string") {
    throw new Error("Struktur ledger Canva tidak valid. Import dihentikan agar progres sebelumnya tidak tertimpa.");
  }
  const sameVisualAssets = parsed.visualFingerprint === visualFingerprint;
  const sameMix = parsed.mixAssetId === mixAssetId;
  return {
    ...parsed,
    productionId: id,
    mixAssetId,
    visualFingerprint,
    visual: sameVisualAssets ? parsed.visual : {},
    audioRef: sameMix ? parsed.audioRef : undefined,
    audioUpload: sameMix ? parsed.audioUpload : "pending",
    audioAdd: sameMix ? parsed.audioAdd : "pending",
  };
}
function writeLedger(value: ImportLedger) {
  value.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(ledgerKey(value.productionId), JSON.stringify(value));
  } catch {
    throw new Error("Canva tidak dapat menyimpan ledger pemulihan di penyimpanan lokal. Import dihentikan agar progres tidak hilang atau aset terduplikasi.");
  }
}
function sceneKey(sceneId: string, shotId: string) { return sceneId + "::" + shotId; }
function visualAssetFingerprint(items: SignedAsset[]): string {
  return items
    .filter(item => item.assetType === "image" || item.assetType === "vfx" || item.assetType === "visual_effect")
    .map(item => {
      if (item.assetType === "image") return "image:" + item.id;
      const metadata = item.metadata || {};
      const visualConfig = {
        effectId: metadata.effectId,
        startMs: metadata.startMs,
        durationMs: metadata.durationMs,
        opacity: metadata.opacity,
        blendMode: metadata.blendMode,
        loop: metadata.loop,
        fit: metadata.fit,
      };
      return [
        item.assetType,
        item.libraryAssetId || item.id,
        item.sceneId || "",
        item.shotId || "",
        item.cueIndex || 1,
        JSON.stringify(visualConfig),
      ].join(":");
    })
    .sort()
    .join("||");
}

export function ProductionImportPanel({ connected }: { connected: boolean }) {
  const isSupported = useFeatureSupport();
  const pageSupported = isSupported(addPage);
  const audioSupported = isSupported(addAudioTrack);
  const [productions, setProductions] = useState<ProductionSummary[]>([]);
  const [productionId, setProductionId] = useState("");
  const [assets, setAssets] = useState<SignedAsset[]>([]);
  const [ledger, setLedger] = useState<ImportLedger | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const voiceAssets = useMemo(() => assets.filter(item => item.assetType === "vo" && Boolean(item.sceneId)), [assets]);
  const fullMixAsset = useMemo(() => assets.find(item =>
    (item.assetType === "derived_mix" || item.assetType === "audio_mix") &&
    !item.sceneId && Boolean(item.durationMs) && Boolean(item.signedUrl)
  ), [assets]);
  const mixSourceVoCount = Number(fullMixAsset?.metadata?.sourceVoCount ?? 0);
  const mixSourceSfxCount = Number(fullMixAsset?.metadata?.sourceSfxCount ?? 0);
  const mixSourceVfxCount = Number(fullMixAsset?.metadata?.sourceVfxCount ?? 0);
  const mixSourceLibraryIds = Array.isArray(fullMixAsset?.metadata?.sourceLibraryAssetIds)
    ? fullMixAsset.metadata.sourceLibraryAssetIds as unknown[]
    : [];
  const mixSourceVfxIds = Array.isArray(fullMixAsset?.metadata?.sourceVfxAssetIds)
    ? fullMixAsset.metadata.sourceVfxAssetIds as unknown[]
    : [];
  const productionSfxAssets = assets.filter(item => item.assetType === "sfx");
  const productionBgmAssets = assets.filter(item => item.assetType === "bgm" && !item.sceneId);
  const productionVfxAssets = assets.filter(item => item.assetType === "vfx" || item.assetType === "visual_effect");
  const requestedSceneGapMs = Number(fullMixAsset?.metadata?.sceneGapMs ?? 500);
  const mixSceneGapMs = Number.isFinite(requestedSceneGapMs) ? Math.max(0, Math.min(2000, requestedSceneGapMs)) : 500;
  const expectedMixDurationMs = voiceAssets.reduce((sum, item) => sum + (item.durationMs || 0), 0) + Math.max(0, voiceAssets.length - 1) * mixSceneGapMs;
  const mixDurationMatches = Boolean(fullMixAsset?.durationMs && Math.abs(fullMixAsset.durationMs - expectedMixDurationMs) <= 1500);
  const expectedBgmCount = Number(fullMixAsset?.metadata?.bgmCueCount ?? 0);
  const mixSourcesMatch = Boolean(fullMixAsset && voiceAssets.length > 0 &&
    mixSourceVoCount === voiceAssets.length &&
    mixSourceSfxCount === productionSfxAssets.length &&
    mixSourceVfxCount === productionVfxAssets.length &&
    expectedBgmCount === productionBgmAssets.length &&
    productionSfxAssets.every(item => Boolean(item.libraryAssetId && item.signedUrl)) &&
    productionBgmAssets.every(item => Boolean(item.libraryAssetId && item.signedUrl)) &&
    productionVfxAssets.every(item => Boolean(item.libraryAssetId && item.signedUrl)) &&
    mixSourceLibraryIds.length >= mixSourceSfxCount + expectedBgmCount &&
    mixSourceVfxIds.length === mixSourceVfxCount);
  const audioPreflightReady = Boolean(fullMixAsset && voiceAssets.length > 0 && mixSourcesMatch && mixDurationMatches);
  const audioPreflightMessage = !voiceAssets.length
    ? "VO tersimpan belum ditemukan untuk produksi ini."
    : !fullMixAsset
      ? "derived_mix aktif belum ditemukan. Render ulang di Fase 5 sebelum import."
      : !mixSourcesMatch
        ? "Jumlah VO/SFX/BGM/VFX atau referensi aset pustaka tidak cocok dengan metadata derived_mix."
        : !mixDurationMatches
          ? "Durasi derived_mix tidak cocok dengan akumulasi VO dan jeda antar-scene."
          : "VO lengkap dan derived_mix lolos pemeriksaan durasi/sumber.";

  const groups = useMemo<ShotGroup[]>(() => {
    const map = new Map<string, ShotGroup>();
    for (const asset of assets) {
      if (!asset.sceneId || !["image", "visual_effect", "vfx"].includes(asset.assetType)) continue;
      const key = sceneKey(asset.sceneId, asset.shotId || "scene");
      const group = map.get(key) || { key, sceneId: asset.sceneId, shotId: asset.shotId || "scene", vfx: [] };
      if (asset.assetType === "image" && !group.image) group.image = asset;
      if (asset.assetType === "visual_effect" || asset.assetType === "vfx") group.vfx.push(asset);
      map.set(key, group);
    }
    return [...map.values()].sort((a, b) =>
      a.sceneId.localeCompare(b.sceneId, undefined, { numeric: true }) ||
      a.shotId.localeCompare(b.shotId, undefined, { numeric: true }));
  }, [assets]);

  async function token() { return auth.getCanvaUserToken(); }

  async function loadProductions() {
    if (!connected) return;
    setBusy(true); setError(""); setProgress("Memuat daftar produksi yang terhubung dengan akun Canva ini...");
    try {
      const bearer = await token();
      const response = await fetch(API_BASE + "/api/canva-app/assets", {
        headers: { Authorization: "Bearer " + bearer }, cache: "no-store",
      });
      const payload = await response.json() as AssetPayload;
      if (!response.ok) throw new Error(payload.error || "Daftar produksi tidak dapat dimuat.");
      const availableProductions = payload.productions ?? [];
      const firstProduction = availableProductions.at(0);
      setProductions(availableProductions);
      if (firstProduction && !availableProductions.some(item => item.productionId === productionId)) {
        setProductionId(firstProduction.productionId);
      }
      setProgress(availableProductions.length
        ? availableProductions.length + " produksi tersedia."
        : "Belum ada aset yang terhubung ke akun Canva ini. Pastikan VO diarsipkan saat Canva OAuth Studio terhubung.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Daftar produksi gagal dimuat.");
    } finally { setBusy(false); }
  }

  async function loadAssets(id = productionId) {
    if (!id) return;
    setBusy(true); setError(""); setProgress("Memuat aset privat dan membuat signed URL sementara...");
    try {
      const bearer = await token();
      const response = await fetch(API_BASE + "/api/canva-app/assets?productionId=" + encodeURIComponent(id), {
        headers: { Authorization: "Bearer " + bearer }, cache: "no-store",
      });
      const payload = await response.json() as AssetPayload;
      if (!response.ok) throw new Error(payload.error || "Aset produksi tidak dapat dimuat.");
      const loadedAssets = payload.assets || [];
      setAssets(loadedAssets);
      const loadedMix = loadedAssets.find(item => (item.assetType === "derived_mix" || item.assetType === "audio_mix") && !item.sceneId);
      const visualFingerprint = visualAssetFingerprint(loadedAssets);
      let previousLedger: ImportLedger | null = null;
      try {
        const previousLedgerRaw = localStorage.getItem(ledgerKey(id));
        previousLedger = previousLedgerRaw ? JSON.parse(previousLedgerRaw) as ImportLedger : null;
      } catch { /* unreadable ledger is treated as a fresh import */ }
      const visualChanged = Boolean(previousLedger?.visualFingerprint && previousLedger.visualFingerprint !== visualFingerprint);
      const mixChanged = Boolean(previousLedger?.mixAssetId && loadedMix?.id && previousLedger.mixAssetId !== loadedMix.id);
      const next = readLedger(id, loadedMix?.id || "", visualFingerprint);
      setLedger(next);
      setProgress((loadedAssets.length + " aset siap diperiksa untuk import.") +
        (visualChanged ? " Aset visual berubah; Canva akan membuat halaman versi baru. Hapus halaman lama secara manual setelah memeriksa hasil." : "") +
        (mixChanged ? " derived_mix berubah; Canva akan menambahkan track audio baru. Hapus track audio lama secara manual setelah memeriksa hasil." : ""));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Aset produksi gagal dimuat.");
    } finally { setBusy(false); }
  }

  function save(next: ImportLedger) {
    writeLedger(next);
    setLedger({ ...next, visual: { ...next.visual } });
  }
  function resolveUncertainPage(key: string) {
    if (!ledger) return;
    const confirmed = window.confirm(
      "Periksa desain Canva terlebih dahulu. Apakah Anda yakin halaman untuk shot ini TIDAK ada? Jika halaman sebenarnya sudah dibuat, retry dapat menghasilkan halaman duplikat."
    );
    if (!confirmed) return;
    const next: ImportLedger = { ...ledger, visual: { ...ledger.visual } };
    const state = { ...(next.visual[key] || {}) };
    if (state.pageStatus !== "unknown" && state.pageStatus !== "creating") return;
    state.pageStatus = "pending";
    state.error = undefined;
    next.visual[key] = state;
    save(next);
    setError("");
    setProgress("Status halaman ditandai belum dibuat. Retry akan memakai ulang referensi gambar/VFX yang sudah terunggah.");
  }

  async function runImport() {
    if (!ledger || !productionId || busy) return;
    if (audioSupported && !audioPreflightReady) { setError(audioPreflightMessage); return; }
    if (!pageSupported) {
      setError("Jenis desain Canva ini tidak mendukung pembuatan halaman tetap. Gunakan desain video/presentasi dengan halaman berdimensi tetap.");
      return;
    }
    setBusy(true); setError("");
    try {
      const pageMeta = await getCurrentPageMetadata();
      if (pageMeta.type !== "absolute" || !pageMeta.dimensions) {
        throw new Error("Canva tidak memberikan dimensi halaman tetap untuk desain ini.");
      }
      const { width, height } = pageMeta.dimensions;
      const visualFingerprint = visualAssetFingerprint(assets);
      let next = readLedger(productionId, fullMixAsset?.id || "", visualFingerprint);
      const total = groups.length;
      let count = 0;
      let workingAssets = assets;
      const refreshSignedAssetsIfNeeded = async () => {
        const expiresSoon = workingAssets.some(item => Date.parse(item.expiresAt) <= Date.now() + 120_000);
        if (!expiresSoon) return;
        setProgress("Memperbarui signed URL sebelum kedaluwarsa...");
        const bearer = await token();
        const response = await fetch(API_BASE + "/api/canva-app/assets?productionId=" + encodeURIComponent(productionId), {
          headers: { Authorization: "Bearer " + bearer }, cache: "no-store",
        });
        const payload = await response.json() as AssetPayload;
        if (!response.ok || !Array.isArray(payload.assets)) throw new Error(payload.error || "Signed URL tidak berhasil diperbarui.");
        workingAssets = payload.assets;
        setAssets(workingAssets);
      };

      for (const group of groups) {
        await refreshSignedAssetsIfNeeded();
        const freshImage = group.image ? workingAssets.find(item => item.id === group.image!.id) : undefined;
        const freshVfx = group.vfx.map(asset => workingAssets.find(item => item.id === asset.id)).filter((item): item is SignedAsset => Boolean(item));
        const key = group.key;
        const state = next.visual[key] || {};
        const vfxImportUncertain = Object.values(state.vfxAssets || {}).some(item => item.status === "unknown" || item.status === "uploading");
        if (state.pageStatus === "unknown" || state.imageUpload === "unknown" || state.videoUpload === "unknown" || state.vfxImageUpload === "unknown" ||
            state.imageUpload === "uploading" || state.videoUpload === "uploading" || state.vfxImageUpload === "uploading" || state.pageStatus === "creating" || vfxImportUncertain) {
          throw new Error("Status import " + key + " belum pasti setelah gangguan sebelumnya. Periksa halaman/aset di Canva terlebih dahulu; sistem menghentikan retry otomatis agar tidak membuat duplikat.");
        }

        if (freshImage && !state.imageRef) {
          next.visual[key] = { ...state, imageUpload: "uploading" }; save(next);
          try {
            const result = await upload({
              type: "image",
              mimeType: freshImage.mimeType as "image/png" | "image/jpeg" | "image/webp",
              url: freshImage.signedUrl,
              thumbnailUrl: freshImage.signedUrl,
              aiDisclosure: "app_generated",
            });
            state.imageRef = result.ref as ImageRef as unknown as string;
            state.imageUpload = "uploaded";
            state.error = undefined;
            next.visual[key] = { ...state }; save(next);
          } catch (reason) {
            state.imageUpload = "unknown";
            state.error = reason instanceof Error ? reason.message : "Status upload gambar belum dapat dipastikan.";
            next.visual[key] = { ...state }; save(next);
            throw reason;
          }
        }

        for (const asset of freshVfx) {
          const existing = state.vfxAssets?.[asset.id];
          if (existing?.status === "uploaded") continue;
          if (existing?.status === "unknown" || existing?.status === "uploading") {
            throw new Error("Status upload VFX " + asset.originalFilename + " belum pasti. Periksa Canva sebelum retry agar tidak membuat duplikat.");
          }
          const mediaType = asset.mimeType.startsWith("image/") ? "image" : "video";
          state.vfxAssets = { ...(state.vfxAssets || {}), [asset.id]: { ref: "", mediaType, status: "uploading" } };
          next.visual[key] = { ...state }; save(next);
          try {
            const result = mediaType === "image"
              ? await upload({
                  type: "image",
                  mimeType: asset.mimeType as "image/png" | "image/jpeg" | "image/webp",
                  url: asset.signedUrl,
                  thumbnailUrl: asset.signedUrl,
                  aiDisclosure: asset.metadata?.aiGenerated === true ? "app_generated" : "none",
                })
              : await upload({
                  type: "video",
                  mimeType: asset.mimeType as "video/mp4" | "video/webm" | "video/quicktime",
                  url: asset.signedUrl,
                  thumbnailImageUrl: freshImage?.signedUrl || "",
                  aiDisclosure: asset.metadata?.aiGenerated === true ? "app_generated" : "none",
                });
            state.vfxAssets = { ...(state.vfxAssets || {}), [asset.id]: {
              ref: result.ref as ImageRef as unknown as string,
              mediaType,
              status: "uploaded",
            } };
            state.error = undefined;
            next.visual[key] = { ...state }; save(next);
          } catch (reason) {
            state.vfxAssets = { ...(state.vfxAssets || {}), [asset.id]: { ref: "", mediaType, status: "unknown" } };
            state.error = reason instanceof Error ? reason.message : "Status upload VFX belum dapat dipastikan.";
            next.visual[key] = { ...state }; save(next);
            throw reason;
          }
        }

        if (state.pageStatus !== "created") {
          const elements: NonNullable<NonNullable<Parameters<typeof addPage>[0]>["elements"]> = [];
          if (state.imageRef) elements.push({
            type: "image", ref: state.imageRef as ImageRef,
            altText: { text: "Share Apa Aja — Scene " + group.sceneId + " Shot " + group.shotId, decorative: false },
            top: 0, left: 0, width, height,
          });
          const savedVfx = Object.values(state.vfxAssets || {}).filter(item => item.status === "uploaded");
          if (savedVfx.length) {
            for (const effect of savedVfx) {
              if (effect.mediaType === "image") elements.push({
                type: "image", ref: effect.ref as ImageRef,
                altText: { text: "Visual Effect — Scene " + group.sceneId + " Shot " + group.shotId, decorative: false },
                top: 0, left: 0, width, height,
              });
              else elements.push({
                type: "video", ref: effect.ref as VideoRef,
                altText: { text: "Visual Effect — Scene " + group.sceneId + " Shot " + group.shotId, decorative: false },
                top: 0, left: 0, width, height,
              });
            }
          } else {
            if (state.vfxImageRef) elements.push({
              type: "image", ref: state.vfxImageRef as ImageRef,
              altText: { text: "Visual Effect — Scene " + group.sceneId + " Shot " + group.shotId, decorative: false },
              top: 0, left: 0, width, height,
            });
            if (state.videoRef) elements.push({
              type: "video", ref: state.videoRef as VideoRef,
              altText: { text: "Visual Effect — Scene " + group.sceneId + " Shot " + group.shotId, decorative: false },
              top: 0, left: 0, width, height,
            });
          }
          if (elements.length) {
            state.pageStatus = "creating"; next.visual[key] = { ...state }; save(next);
            try {
              await addPage({ title: "SAS " + productionId + " · Scene " + group.sceneId + " · Shot " + group.shotId, elements });
              state.pageStatus = "created"; state.error = undefined; next.visual[key] = { ...state }; save(next);
              await new Promise(resolve => window.setTimeout(resolve, 1100));
            } catch (reason) {
              state.pageStatus = "unknown";
              state.error = reason instanceof Error ? reason.message : "Status pembuatan halaman belum dapat dipastikan.";
              next.visual[key] = { ...state }; save(next);
              throw reason;
            }
          }
        }
        count += 1;
        setProgress("Visual " + count + "/" + total + " selesai atau sudah tercatat.");
      }

      await refreshSignedAssetsIfNeeded();
      const fullMix = workingAssets.find(item => (item.assetType === "audio_mix" || item.assetType === "derived_mix") && !item.sceneId && item.durationMs && item.signedUrl);
      if (fullMix && audioSupported) {
        if (next.audioAdd === "unknown" || next.audioAdd === "adding" || next.audioUpload === "unknown" || next.audioUpload === "uploading") {
          throw new Error("Status import audio mix belum pasti. Periksa timeline Canva sebelum mencoba lagi agar track tidak terduplikasi.");
        }
        if (!next.audioRef) {
          next.audioUpload = "uploading"; save(next);
          try {
            const result = await upload({
              type: "audio",
              title: fullMix.originalFilename,
              url: fullMix.signedUrl,
              mimeType: fullMix.mimeType as "audio/mpeg" | "audio/mp3" | "audio/wav" | "audio/mp4",
              durationMs: fullMix.durationMs as number,
              aiDisclosure: "app_generated",
            });
            next.audioRef = result.ref as AudioRef as unknown as string;
            next.audioUpload = "uploaded"; save(next);
          } catch (reason) {
            next.audioUpload = "unknown"; save(next); throw reason;
          }
        }
        if (next.audioAdd !== "added") {
          next.audioAdd = "adding"; save(next);
          try {
            await addAudioTrack({ ref: next.audioRef as AudioRef });
            next.audioAdd = "added"; save(next);
          } catch (reason) {
            next.audioAdd = "unknown"; save(next); throw reason;
          }
        }
      } else if (fullMix && !audioSupported) {
        next.audioAdd = "unsupported"; save(next);
      }

      const pagesExpected = groups.filter(group => group.image || group.vfx.length > 0).length;
      const pagesCreated = groups.filter(group => next.visual[group.key]?.pageStatus === "created").length;
      const audioRequired = Boolean(fullMix);
      const audioDone = !audioRequired || !audioSupported || next.audioAdd === "added" || next.audioAdd === "unsupported";
      const complete = pagesCreated >= pagesExpected && audioDone;
      setProgress(complete
        ? "Import selesai: " + pagesCreated + " halaman visual" + (audioRequired ? " dan audio mix" : "") + " sudah tercatat."
        : "Import parsial. Periksa status audio atau aset yang belum tersedia; aset master tetap aman di Supabase.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Import Canva gagal.");
      setProgress("Import dihentikan dengan aman. Progres yang sudah terkonfirmasi tetap tersimpan.");
    } finally { setBusy(false); }
  }

  useEffect(() => { if (connected) void loadProductions(); }, [connected]);

  if (!connected) return null;

  return (
    <section style={{ marginTop: 16, padding: 14, border: "1px solid #e5e1ed", borderRadius: 14, background: "#fff" }}>
      <h2 style={{ margin: "0 0 8px", fontSize: 16 }}>Import Produksi dari Supabase</h2>
      <p style={{ margin: "0 0 12px", color: "#655f6d", fontSize: 12, lineHeight: 1.5 }}>
        Hanya aset yang metadata kepemilikannya cocok dengan akun Canva ini yang akan ditampilkan. File master tetap privat di Supabase.
      </p>
      <div style={{ display: "grid", gap: 8 }}>
        <select value={productionId} onChange={event => setProductionId(event.target.value)} disabled={busy} style={{ minHeight: 40, padding: 8, border: "1px solid #ddd6e8", borderRadius: 8 }}>
          <option value="">Pilih produksi...</option>
          {productions.map(item => <option key={item.productionId} value={item.productionId}>{item.productionId} · {item.assetCount} aset</option>)}
        </select>
        {productions.length === 0 && <p role="status" style={{ margin: 0, padding: 10, borderRadius: 8, background: "#fff7e8", color: "#76521c", fontSize: 12, lineHeight: 1.5 }}>
          Belum ada produksi yang tertaut ke akun Canva ini. Buka Share Apa Aja Studio pada produksi yang berisi VO tersimpan, lalu tekan “Tautkan VO tersimpan ke Canva” di Fase 3. Setelah proses berhasil, tekan “Perbarui daftar produksi” di sini. File tidak perlu di-generate ulang.
        </p>}
        <button type="button" onClick={() => void loadProductions()} disabled={busy} style={buttonStyle}>Perbarui daftar produksi</button>
        <button type="button" onClick={() => void loadAssets()} disabled={busy || !productionId} style={buttonStyle}>Muat aset produksi</button>
        <p style={{ margin: 0, fontSize: 12, color: "#655f6d" }}>{assets.length} aset · {groups.length} kelompok scene/shot</p>
        <p style={{ margin: 0, fontSize: 12, color: "#655f6d" }}>Halaman Canva: {pageSupported ? "didukung" : "tidak didukung"} · Audio track: {audioSupported ? "didukung" : "tidak didukung"}</p>
        <p role="status" style={{ margin: 0, fontSize: 12, color: audioPreflightReady ? "#267447" : "#a12622" }}>Preflight Audio: {audioPreflightReady ? "LULUS" : "BELUM LULUS"} · {audioPreflightMessage}</p>
        <p style={{ margin: 0, fontSize: 12, color: "#655f6d" }}>VO: {voiceAssets.length} scene · derived_mix: {fullMixAsset ? (fullMixAsset.durationMs || 0) + " ms" : "belum tersedia"} · Desain: {audioSupported ? "Visual & Audio" : "Visual saja (jenis desain tidak mendukung audio track)"}</p>
        {ledger && (
          <CanvaImportPanel
            productionTitle={productionId}
            scenes={groups.map(group => {
              const state = ledger.visual[group.key] || {};
              return {
                key: group.key,
                sceneId: group.sceneId,
                shotId: group.shotId,
                hasImage: Boolean(group.image),
                imageUploaded: state.imageUpload === "uploaded" && Boolean(state.imageRef),
                vfxCount: group.vfx.length,
                vfxUploaded: Object.values(state.vfxAssets || {}).filter(item => item.status === "uploaded").length,
                pageStatus: state.pageStatus || "pending",
                error: state.error,
                canResolvePageUncertain: (state.pageStatus === "unknown" || state.pageStatus === "creating") && !(state.imageUpload === "unknown" || state.imageUpload === "uploading" || Object.values(state.vfxAssets || {}).some(item => item.status === "unknown" || item.status === "uploading")),
                uploadUncertain: state.imageUpload === "unknown" || state.imageUpload === "uploading" || state.videoUpload === "unknown" || state.videoUpload === "uploading" || state.vfxImageUpload === "unknown" || state.vfxImageUpload === "uploading" || Object.values(state.vfxAssets || {}).some(item => item.status === "unknown" || item.status === "uploading"),
              };
            })}
            progressPercent={(() => {
              const visualTasks = groups.reduce((sum, group) => sum + (group.image ? 1 : 0) + group.vfx.length + ((group.image || group.vfx.length) ? 1 : 0), 0);
              const audioTasks = fullMixAsset && audioSupported ? 2 : 0;
              const total = visualTasks + audioTasks;
              const doneVisual = groups.reduce((sum, group) => {
                const state = ledger.visual[group.key] || {};
                return sum + (state.imageUpload === "uploaded" && state.imageRef ? 1 : 0) +
                  Object.values(state.vfxAssets || {}).filter(item => item.status === "uploaded").length +
                  (state.pageStatus === "created" ? 1 : 0);
              }, 0);
              const doneAudio = (ledger.audioUpload === "uploaded" ? 1 : 0) + (ledger.audioAdd === "added" ? 1 : 0);
              return total > 0 ? Math.round(((doneVisual + doneAudio) / total) * 100) : 0;
            })()}
            progressLabel={progress || "Siap melanjutkan import dari progres tersimpan."}
            busy={busy}
            globalError={error || null}
            isCompleted={Boolean(ledger && groups.filter(group => group.image || group.vfx.length).every(group => ledger.visual[group.key]?.pageStatus === "created") && (!fullMixAsset || !audioSupported || ledger.audioAdd === "added" || ledger.audioAdd === "unsupported"))}
            canStart={Boolean(ledger && assets.length && pageSupported && (!audioSupported || audioPreflightReady))}
            audioSupported={audioSupported}
            hasDerivedMix={Boolean(fullMixAsset)}
            audioUploadStatus={ledger.audioUpload || "pending"}
            audioAddStatus={ledger.audioAdd || "pending"}
            onStart={() => void runImport()}
            onResolvePageUncertain={resolveUncertainPage}
          />
        )}
        {ledger && <small style={{ color: "#77717f" }}>Ledger tersimpan lokal · terakhir diperbarui {new Date(ledger.updatedAt).toLocaleString()}</small>}
      </div>
    </section>
  );
}

const buttonStyle: React.CSSProperties = {
  minHeight: 42, padding: "10px 12px", border: 0, borderRadius: 9,
  color: "#fff", background: "#6b45c6", fontSize: 12, fontWeight: 700, cursor: "pointer",
};
