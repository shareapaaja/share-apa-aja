import { useEffect, useState } from "react";
import { auth } from "@canva/user";
import { upload } from "@canva/asset";
import { addElementAtPoint, addElementAtCursor } from "@canva/design";
import { useFeatureSupport } from "@canva/app-hooks";
import { ProductionImportPanel } from "./production-import";

type RenderedImage = {
  id: string;
  sceneId: number;
  shotId: string;
  assetId: string;
  storageAssetId?: string;
  jobId: string;
  imageUrl: string;
  createdAt: string;
  expiresAt: string;
};

type ApiPayload = {
  connected?: boolean;
  images?: RenderedImage[];
  storageReady?: boolean;
  message?: string;
  error?: string;
};

type DiagnosticPayload = {
  endpointReachable: boolean;
  appIdConfigured: boolean;
  imageStoreConfigured: boolean;
  requestOriginRecognizedAsCanva: boolean;
  originMatchesConfiguredApp: boolean;
  expectedOrigin: string | null;
  observedOrigin: string | null;
  nextCheck: string;
};

const CONNECTION_KEY = "sas.canva.backend.connected.v1";

async function getUserToken(): Promise<string> {
  return auth.getCanvaUserToken();
}

export function App() {
  const isSupported = useFeatureSupport();
  const addAtPoint = isSupported(addElementAtPoint);
  const addAtCursor = isSupported(addElementAtCursor);
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [images, setImages] = useState<RenderedImage[]>([]);
  const [message, setMessage] = useState("Hubungkan Canva ke Share Apa Aja Studio untuk melihat hasil render Fase 4.");
  const [diagnostic, setDiagnostic] = useState<DiagnosticPayload | null>(null);

  async function requestImages(token: string) {
    const response = await fetch("https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev/api/canva-app/images", {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const payload = await response.json() as ApiPayload;
    if (!response.ok && response.status !== 503) throw new Error(payload.error || payload.message || "Daftar gambar tidak dapat dimuat.");
    setImages(Array.isArray(payload.images) ? payload.images : []);
    setMessage(payload.message || "Daftar gambar berhasil diperbarui.");
  }

  async function runDiagnostics() {
    setBusy(true);
    setDiagnostic(null);
    setMessage("Memeriksa jalur koneksi Canva tanpa mengirim token...");
    try {
      const response = await fetch("https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev/api/canva-app/diagnostics", { method: "GET", cache: "no-store" });
      if (!response.ok) throw new Error(`Endpoint diagnostik merespons HTTP ${response.status}.`);
      const result = await response.json() as DiagnosticPayload;
      setDiagnostic(result);
      setMessage(result.nextCheck);
    } catch (error) {
      setMessage(error instanceof Error ? `Diagnostik gagal dijangkau: ${error.message}` : "Diagnostik gagal dijangkau. Browser mungkin memblokir CORS atau endpoint tidak dapat diakses.");
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    setBusy(true);
    setMessage("Memverifikasi koneksi Canva...");
    try {
      const token = await getUserToken();
      const response = await fetch("https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev/api/canva-app/connect", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json() as ApiPayload;
      if (!response.ok || !payload.connected) throw new Error(payload.error || "Canva belum dapat dihubungkan ke Share Apa Aja Studio.");
      localStorage.setItem(CONNECTION_KEY, "1");
      setConnected(true);
      await requestImages(token);
    } catch (error) {
      localStorage.removeItem(CONNECTION_KEY);
      setConnected(false);
      setMessage(error instanceof Error ? error.message : "Koneksi gagal. Silakan coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshImages() {
    setBusy(true);
    try {
      const token = await getUserToken();
      await requestImages(token);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gambar tidak dapat dimuat.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    try {
      const token = await getUserToken();
      const response = await fetch("https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev/api/canva-app/disconnect", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json() as ApiPayload;
      if (!response.ok) throw new Error(payload.error || "Koneksi belum dapat diputuskan.");
      localStorage.removeItem(CONNECTION_KEY);
      setConnected(false);
      setImages([]);
      setMessage("Koneksi panel ke Share Apa Aja Studio telah diputuskan.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Koneksi belum dapat diputuskan.");
    } finally {
      setBusy(false);
    }
  }

  async function addRenderedImage(image: RenderedImage) {
    if (!addAtPoint && !addAtCursor) {
      setMessage("Jenis desain ini belum mendukung penambahan gambar dari panel.");
      return;
    }
    setBusy(true);
    setMessage(`Menambahkan ${image.shotId} ke desain Canva...`);
    try {
      const asset = await upload({
        type: "image",
        mimeType: "image/png",
        url: image.imageUrl,
        thumbnailUrl: image.imageUrl,
        aiDisclosure: "app_generated",
      });
      const options = {
        type: "image" as const,
        ref: asset.ref,
        altText: { text: `Share Apa Aja Studio — Scene ${image.sceneId}, Shot ${image.shotId}`, decorative: false },
      };
      if (addAtPoint) await addElementAtPoint(options);
      else await addElementAtCursor(options);
      setMessage(`Berhasil! ${image.shotId} sudah ditambahkan ke desain Canva.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Gambar gagal ditambahkan. Tautan gambar mungkin sudah kedaluwarsa.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    if (localStorage.getItem(CONNECTION_KEY) === "1") {
      void (async () => {
        setBusy(true);
        try {
          const token = await getUserToken();
          const response = await fetch("https://feat-canva-app-sdk-connectio.share-apa-aja.pages.dev/api/canva-app/connect", {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          });
          const payload = await response.json() as ApiPayload;
          if (!response.ok || !payload.connected) throw new Error(payload.error || "Sesi Canva tidak valid.");
          if (active) {
            setConnected(true);
            await requestImages(token);
          }
        } catch (error) {
          localStorage.removeItem(CONNECTION_KEY);
          if (active) {
            setConnected(false);
            setImages([]);
            setMessage(error instanceof Error ? error.message : "Koneksi perlu dibuat ulang.");
          }
        } finally {
          if (active) setBusy(false);
        }
      })();
    }
    return () => { active = false; };
  }, []);

  return (
    <main style={styles.page}>
      <div style={styles.brand}>
        <div style={styles.mark}>SA</div>
        <div>
          <h1 style={styles.title}>Share Apa Aja Studio</h1>
          <p style={styles.subtitle}>Canva App · Preview</p>
        </div>
      </div>

      <section style={styles.connectionPanel}>
        <div style={styles.connectionTop}>
          <span style={{ ...styles.status, ...(connected ? styles.connected : styles.disconnected) }}>
            {connected ? "TERHUBUNG" : "BELUM TERHUBUNG"}
          </span>
        </div>
        <h2 style={styles.heading}>Koneksi Share Apa Aja Studio</h2>
        <p style={styles.body}>
          Hubungkan panel ini untuk mengambil gambar hasil render Fase 4 dan memasukkannya langsung ke desain Canva.
        </p>
        {connected ? (
          <button type="button" onClick={disconnect} disabled={busy} style={styles.secondaryButton}>
            Putuskan Koneksi
          </button>
        ) : (
          <button type="button" onClick={connect} disabled={busy} style={styles.button}>
            {busy ? "Menghubungkan..." : "Connect ke Share Apa Aja Studio"}
          </button>
        )}
      </section>

      <section style={styles.diagnosticPanel}>
        <h2 style={styles.heading}>Pemeriksaan koneksi</h2>
        <p style={styles.body}>Pemeriksaan aman untuk memisahkan masalah jangkauan endpoint dan kecocokan origin. Tidak mengirim token Canva.</p>
        <div style={styles.diagnosticResults}>
          <p style={styles.diagnosticLine}>Origin panel Canva (window.location.origin):</p>
          <code style={styles.originValue}>{window.location.origin}</code>
          <p style={styles.diagnosticLine}>Origin halaman induk (document.referrer):</p>
          <code style={styles.originValue}>{(() => { try { return document.referrer ? new URL(document.referrer).origin : "tidak tersedia"; } catch { return "tidak dapat dibaca"; } })()}</code>
          <p style={styles.diagnosticHint}>Kirim kedua nilai ini jika pemeriksaan endpoint masih gagal. Nilai tersebut tidak berisi token atau data akun.</p>
        </div>
        <button type="button" onClick={runDiagnostics} disabled={busy} style={styles.secondaryButton}>
          {busy ? "Memeriksa..." : "Periksa koneksi"}
        </button>
        {diagnostic && (
          <div style={styles.diagnosticResults}>
            <p style={styles.diagnosticLine}>Endpoint backend: <strong>{diagnostic.endpointReachable ? "TERJANGKAU" : "GAGAL"}</strong></p>
            <p style={styles.diagnosticLine}>CANVA_APP_ID Preview: <strong>{diagnostic.appIdConfigured ? "TERPASANG" : "BELUM TERPASANG"}</strong></p>
            <p style={styles.diagnosticLine}>KV gambar: <strong>{diagnostic.imageStoreConfigured ? "TERPASANG" : "BELUM TERPASANG"}</strong></p>
            <p style={styles.diagnosticLine}>Origin Canva dikenali: <strong>{diagnostic.requestOriginRecognizedAsCanva ? "YA" : "TIDAK"}</strong></p>
            <p style={styles.diagnosticLine}>Origin cocok dengan App ID: <strong>{diagnostic.originMatchesConfiguredApp ? "YA" : "TIDAK"}</strong></p>
            <p style={styles.diagnosticLine}>Origin terdeteksi: <code>{diagnostic.observedOrigin || "tidak terbaca"}</code></p>
            <p style={styles.diagnosticLine}>Origin yang diharapkan: <code>{diagnostic.expectedOrigin || "belum tersedia"}</code></p>
            <p style={styles.diagnosticHint}>{diagnostic.nextCheck}</p>
          </div>
        )}
      </section>

      {connected && (
        <section style={styles.imagesPanel}>
          <div style={styles.imagesHeader}>
            <div>
              <h2 style={styles.heading}>Hasil Render Fase 4</h2>
              <p style={styles.small}>{images.length} gambar tersedia</p>
            </div>
            <button type="button" onClick={refreshImages} disabled={busy} style={styles.refreshButton}>↻</button>
          </div>
          {images.length === 0 ? (
            <p style={styles.body}>Belum ada gambar yang tersinkron. Setelah merender gambar di Fase 4, hasilnya akan muncul di sini.</p>
          ) : (
            <div style={styles.imageList}>
              {images.map((image) => (
                <article key={image.id} style={styles.imageCard}>
                  <img src={image.imageUrl} alt={`Hasil render ${image.shotId}`} style={styles.image} />
                  <div style={styles.imageInfo}>
                    <strong>Scene {image.sceneId} · Shot {image.shotId}</strong>
                    <small style={styles.small}>Asset Canva: {image.assetId.slice(0, 12)}…</small>
                  </div>
                  <button type="button" onClick={() => void addRenderedImage(image)} disabled={busy} style={styles.button}>
                    Tambahkan ke Desain Canva
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <ProductionImportPanel connected={connected} />

      <p role="status" aria-live="polite" style={styles.message}>{message}</p>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: { boxSizing: "border-box", minHeight: "100vh", padding: 16, color: "#202124", background: "#ffffff", fontFamily: "Arial, sans-serif" },
  brand: { display: "flex", alignItems: "center", gap: 12, marginBottom: 18 },
  mark: { display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: 12, color: "#ffffff", background: "#6b45c6", fontWeight: 800 },
  title: { margin: 0, fontSize: 17, lineHeight: 1.3 },
  subtitle: { margin: "3px 0 0", color: "#686868", fontSize: 12 },
  connectionPanel: { padding: 16, border: "1px solid #e5e1ed", borderRadius: 14, background: "#fbfaff" },
  connectionTop: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  status: { display: "inline-block", padding: "5px 8px", borderRadius: 20, fontSize: 10, fontWeight: 700, letterSpacing: 0.5 },
  connected: { color: "#27643b", background: "#e9f6ed" },
  disconnected: { color: "#875d1a", background: "#fff4dc" },
  heading: { margin: "12px 0 7px", fontSize: 16, lineHeight: 1.3 },
  body: { margin: "0 0 14px", color: "#55515d", fontSize: 13, lineHeight: 1.55 },
  button: { width: "100%", minHeight: 44, padding: "11px 14px", border: 0, borderRadius: 10, color: "#ffffff", background: "#6b45c6", fontSize: 13, fontWeight: 700, cursor: "pointer" },
  secondaryButton: { width: "100%", minHeight: 44, padding: "11px 14px", border: "1px solid #d9d4e3", borderRadius: 10, color: "#45385d", background: "#ffffff", fontSize: 13, fontWeight: 700, cursor: "pointer" },
  diagnosticPanel: { marginTop: 14, padding: 14, border: "1px solid #ece9f1", borderRadius: 14, background: "#fbfaff" },
  diagnosticResults: { marginTop: 12, padding: 10, borderRadius: 10, background: "#ffffff" },
  diagnosticLine: { margin: "5px 0", fontSize: 12, lineHeight: 1.45, overflowWrap: "anywhere" },
  originValue: { display: "block", margin: "4px 0 9px", padding: 8, borderRadius: 8, background: "#f3f0f8", color: "#3e3154", fontSize: 11, lineHeight: 1.5, overflowWrap: "anywhere" },
  diagnosticHint: { margin: "10px 0 0", paddingTop: 9, borderTop: "1px solid #ece9f1", fontSize: 12, lineHeight: 1.5, color: "#55446f" },
  imagesPanel: { marginTop: 16, padding: 14, border: "1px solid #ece9f1", borderRadius: 14, background: "#ffffff" },
  imagesHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  small: { display: "block", color: "#77717f", fontSize: 11, lineHeight: 1.4 },
  refreshButton: { width: 38, height: 38, border: "1px solid #e5e1ed", borderRadius: 10, background: "#ffffff", fontSize: 20 },
  imageList: { display: "grid", gap: 12 },
  imageCard: { overflow: "hidden", border: "1px solid #ece9f1", borderRadius: 12, padding: 10 },
  image: { display: "block", width: "100%", maxHeight: 210, objectFit: "cover", borderRadius: 8, background: "#f2f0f6" },
  imageInfo: { display: "grid", gap: 4, padding: "9px 0" },
  message: { margin: "13px 2px 0", color: "#55515d", fontSize: 12, lineHeight: 1.5 },
};
