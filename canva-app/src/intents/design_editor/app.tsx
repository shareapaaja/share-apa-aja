import { useState } from "react";
import { useFeatureSupport } from "@canva/app-hooks";
import { upload } from "@canva/asset";
import { addElementAtPoint, addElementAtCursor } from "@canva/design";

const SAMPLE_IMAGE_URL =
  "https://www.canva.dev/example-assets/image-import/image.jpg";
const SAMPLE_THUMBNAIL_URL =
  "https://www.canva.dev/example-assets/image-import/thumbnail.jpg";

export function App() {
  const isSupported = useFeatureSupport();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(
    "Panel Share Apa Aja Studio berhasil dimuat di Canva."
  );

  const addAtPoint = isSupported(addElementAtPoint);
  const addAtCursor = isSupported(addElementAtCursor);

  async function addSampleImage() {
    if (!addAtPoint && !addAtCursor) {
      setMessage(
        "Jenis desain ini belum mendukung penambahan gambar melalui konteks Canva saat ini."
      );
      return;
    }

    setBusy(true);
    setMessage("Mengunggah gambar contoh ke Canva...");

    try {
      const asset = await upload({
        type: "image",
        mimeType: "image/jpeg",
        url: SAMPLE_IMAGE_URL,
        thumbnailUrl: SAMPLE_THUMBNAIL_URL,
        aiDisclosure: "none",
      });

      if (addAtPoint) {
        await addElementAtPoint({
          type: "image",
          ref: asset.ref,
          altText: {
            text: "Gambar uji integrasi Share Apa Aja Studio",
            decorative: false,
          },
        });
      } else {
        await addElementAtCursor({
          type: "image",
          ref: asset.ref,
          altText: {
            text: "Gambar uji integrasi Share Apa Aja Studio",
            decorative: false,
          },
        });
      }

      setMessage("Berhasil! Gambar uji sudah ditambahkan ke desain Canva.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? `Gagal menambahkan gambar: ${error.message}`
          : "Gagal menambahkan gambar ke desain Canva."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={styles.page}>
      <div style={styles.brand}>
        <div style={styles.mark}>SA</div>
        <div>
          <h1 style={styles.title}>Share Apa Aja Studio</h1>
          <p style={styles.subtitle}>Canva App · Preview</p>
        </div>
      </div>

      <section style={styles.panel}>
        <span style={styles.status}>PANEL AKTIF</span>
        <h2 style={styles.heading}>Hubungkan alur produksi kreatif</h2>
        <p style={styles.body}>
          Panel ini adalah jembatan Share Apa Aja Studio ke editor Canva.
          Tahap pertama memverifikasi bahwa aplikasi dapat dimuat dan
          menambahkan aset ke desain.
        </p>
        <button
          type="button"
          onClick={addSampleImage}
          disabled={busy || (!addAtPoint && !addAtCursor)}
          style={{
            ...styles.button,
            opacity: busy || (!addAtPoint && !addAtCursor) ? 0.55 : 1,
          }}
        >
          {busy ? "Memproses..." : "Uji Tambahkan Gambar ke Desain"}
        </button>
        <p role="status" aria-live="polite" style={styles.message}>
          {message}
        </p>
      </section>

      <p style={styles.footer}>
        Tahap berikutnya: menampilkan hasil render Fase 4 dari Share Apa Aja
        Studio dan memasukkannya ke desain Canva.
      </p>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    boxSizing: "border-box",
    minHeight: "100vh",
    padding: 16,
    color: "#202124",
    background: "#ffffff",
    fontFamily: "Arial, sans-serif",
  },
  brand: { display: "flex", alignItems: "center", gap: 12, marginBottom: 20 },
  mark: {
    display: "grid",
    placeItems: "center",
    width: 42,
    height: 42,
    borderRadius: 12,
    color: "#ffffff",
    background: "#6b45c6",
    fontWeight: 800,
  },
  title: { margin: 0, fontSize: 17, lineHeight: 1.3 },
  subtitle: { margin: "3px 0 0", color: "#686868", fontSize: 12 },
  panel: {
    padding: 16,
    border: "1px solid #e5e1ed",
    borderRadius: 14,
    background: "#fbfaff",
  },
  status: {
    display: "inline-block",
    padding: "5px 8px",
    borderRadius: 20,
    color: "#3b7b52",
    background: "#e9f6ed",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: 0.5,
  },
  heading: { margin: "13px 0 8px", fontSize: 18, lineHeight: 1.3 },
  body: { margin: "0 0 16px", color: "#55515d", fontSize: 13, lineHeight: 1.6 },
  button: {
    width: "100%",
    minHeight: 44,
    padding: "11px 14px",
    border: 0,
    borderRadius: 10,
    color: "#ffffff",
    background: "#6b45c6",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
  message: {
    margin: "13px 0 0",
    color: "#55515d",
    fontSize: 12,
    lineHeight: 1.5,
  },
  footer: {
    margin: "18px 2px 0",
    color: "#77717f",
    fontSize: 11,
    lineHeight: 1.5,
  },
};