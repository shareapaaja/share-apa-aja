export type HandoffResult = {
  method: "android-share" | "download" | "cancelled";
  message: string;
};

function downloadBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function shareAudioFile(
  dataUrl: string,
  fileName: string,
  title: string,
): Promise<HandoffResult> {
  const response = await fetch(dataUrl);
  if (!response.ok) throw new Error("File audio sementara tidak dapat dibaca.");
  const blob = await response.blob();
  const file = new File([blob], fileName, { type: blob.type || "audio/mpeg" });

  if (typeof navigator.share === "function") {
    try {
      const shareData: ShareData = {
        title,
        text: "Audio dari Share Apa Aja Studio. Pilih CapCut jika tersedia di menu berbagi.",
        files: [file],
      };
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
        return {
          method: "android-share",
          message: "Menu berbagi Android terbuka. Pilih CapCut jika tersedia.",
        };
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return { method: "cancelled", message: "Berbagi dibatalkan. File tidak dikirim." };
      }
      // Fall through to a normal file download when the browser cannot share files.
    }
  }

  downloadBlob(blob, fileName);
  return {
    method: "download",
    message: "Browser tidak mendukung berbagi file langsung. MP3 diunduh; impor file tersebut ke CapCut.",
  };
}

export function downloadJsonFile(value: unknown, fileName: string): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  downloadBlob(blob, fileName);
}

export async function shareImageFile(url: string, fileName: string, title: string): Promise<HandoffResult> {
  const response = await fetch(url);
  if (!response.ok) throw new Error("File gambar sementara tidak dapat dibaca.");
  const blob = await response.blob();
  const file = new File([blob], fileName, { type: blob.type || "image/png" });
  if (typeof navigator.share === "function") {
    try {
      const shareData: ShareData = { title, text: "Gambar dari Share Apa Aja Studio. Pilih CapCut jika tersedia di menu berbagi.", files: [file] };
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share(shareData);
        return { method: "android-share", message: "Menu berbagi Android terbuka. Pilih CapCut jika tersedia." };
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return { method: "cancelled", message: "Berbagi gambar dibatalkan." };
    }
  }
  downloadBlob(blob, fileName);
  return { method: "download", message: "Browser mengunduh gambar. Impor file tersebut ke CapCut." };
}
