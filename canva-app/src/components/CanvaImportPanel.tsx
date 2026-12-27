import React from "react";
import {
  Rows,
  Columns,
  Column,
  Button,
  Text,
  Title,
  Badge,
  ProgressBar,
  Alert,
  Box,
} from "@canva/app-ui-kit";

export type CanvaImportSceneStatus = {
  key: string;
  sceneId: string;
  shotId: string;
  hasImage: boolean;
  imageUploaded: boolean;
  vfxCount: number;
  vfxUploaded: number;
  pageStatus: "pending" | "creating" | "created" | "unknown";
  error?: string;
  canResolvePageUncertain: boolean;
  uploadUncertain: boolean;
};

export interface CanvaImportPanelProps {
  productionTitle: string;
  scenes: CanvaImportSceneStatus[];
  progressPercent: number;
  progressLabel: string;
  busy: boolean;
  globalError: string | null;
  isCompleted: boolean;
  canStart: boolean;
  audioSupported: boolean;
  hasDerivedMix: boolean;
  audioUploadStatus: string;
  audioAddStatus: string;
  onStart: () => void;
  onResolvePageUncertain: (key: string) => void;
}

export function CanvaImportPanel({
  productionTitle,
  scenes,
  progressPercent,
  progressLabel,
  busy,
  globalError,
  isCompleted,
  canStart,
  audioSupported,
  hasDerivedMix,
  audioUploadStatus,
  audioAddStatus,
  onStart,
  onResolvePageUncertain,
}: CanvaImportPanelProps) {
  const failedOrUncertain = scenes.some(scene =>
    scene.pageStatus === "unknown" || scene.pageStatus === "creating" ||
    Boolean(scene.error) || scene.uploadUncertain
  ) || audioUploadStatus === "unknown" || audioUploadStatus === "uploading" ||
    audioAddStatus === "unknown" || audioAddStatus === "adding";

  const primaryLabel = busy
    ? "Sedang Menyusun..."
    : isCompleted
      ? "Import Selesai"
      : globalError || failedOrUncertain
        ? "Periksa Titik Gagal"
        : scenes.some(scene => scene.pageStatus === "created" || scene.imageUploaded || scene.vfxUploaded > 0)
          ? "Lanjutkan Import"
          : "Tata Semua Scene ke Canva";

  return (
    <Rows spacing="2u">
      <Rows spacing="0.5u">
        <Title size="small">{productionTitle}</Title>
        <Text size="small" tone="tertiary">
          {scenes.filter(scene => scene.pageStatus === "created").length} dari {scenes.length} shot berhasil dibuat sebagai halaman Canva
        </Text>
      </Rows>

      {hasDerivedMix && !audioSupported && (
        <Alert tone="warn">
          Desain Canva ini tidak mendukung timeline audio. Import visual dapat dilanjutkan tanpa memasang derived mix.
        </Alert>
      )}

      <Box padding="1.5u" border="standard" borderRadius="standard">
        <Rows spacing="1u">
          <Columns align="center">
            <Column>
              <Text size="small" weight="bold">Progres Import</Text>
            </Column>
            <Column width="content">
              <Text size="small" weight="bold">{progressPercent}%</Text>
            </Column>
          </Columns>
          <ProgressBar value={progressPercent} ariaLabel="Progres import ke Canva" />
          <Text size="xsmall" tone="tertiary">{progressLabel}</Text>
        </Rows>
      </Box>

      {globalError && (
        <Alert tone="critical">
          {globalError} Aset yang statusnya sudah terkonfirmasi tetap disimpan di ledger. Status yang belum pasti tidak akan diulang otomatis.
        </Alert>
      )}

      <Button
        variant="primary"
        stretch
        disabled={busy || !canStart || isCompleted || failedOrUncertain}
        onClick={onStart}
      >
        {primaryLabel}
      </Button>

      <Rows spacing="1u">
        <Text size="small" weight="bold">Rincian Status Shot</Text>
        {scenes.map(scene => {
          const isDone = scene.pageStatus === "created";
          const isUncertain = scene.pageStatus === "unknown" || scene.pageStatus === "creating" || scene.uploadUncertain;
          const isUploaded = !isDone && !isUncertain &&
            (scene.imageUploaded || scene.vfxUploaded > 0);
          return (
            <Box key={scene.key} padding="1u" border="standard" borderRadius="standard">
              <Rows spacing="0.5u">
                <Columns align="center">
                  <Column>
                    <Text size="small" weight="medium">Scene {scene.sceneId} · Shot {scene.shotId}</Text>
                  </Column>
                  <Column width="content">
                    {isDone ? <Badge tone="positive" text="Selesai" /> :
                      isUncertain ? <Badge tone="critical" text="Perlu pemeriksaan" /> :
                      isUploaded ? <Badge tone="info" text="Aset terunggah" /> :
                      <Badge tone="neutral" text="Menunggu" />}
                  </Column>
                </Columns>
                <Text size="xsmall" tone="tertiary">
                  {[
                    scene.hasImage ? (scene.imageUploaded ? "Gambar ✓" : "Gambar menunggu") : null,
                    scene.vfxCount ? ("VFX " + scene.vfxUploaded + "/" + scene.vfxCount) : null,
                    isDone ? "Halaman ✓" : "Halaman belum dibuat",
                  ].filter(Boolean).join(" · ")}
                </Text>
                {scene.error && <Text size="xsmall" tone="critical">{scene.error}</Text>}
                {scene.canResolvePageUncertain && (
                  <Button variant="tertiary" stretch disabled={busy} onClick={() => onResolvePageUncertain(scene.key)}>
                    Saya sudah cek Canva: halaman belum ada, izinkan retry
                  </Button>
                )}
              </Rows>
            </Box>
          );
        })}
      </Rows>

      {hasDerivedMix && (
        <Box padding="1u" border="standard" borderRadius="standard">
          <Rows spacing="0.5u">
            <Columns align="center">
              <Column><Text size="small" weight="medium">Master Audio · Derived Mix</Text></Column>
              <Column width="content">
                {audioAddStatus === "added" ? <Badge tone="positive" text="Terpasang" /> :
                  audioAddStatus === "unsupported" ? <Badge tone="neutral" text="Tidak didukung" /> :
                  audioUploadStatus === "uploaded" ? <Badge tone="info" text="Terunggah" /> :
                  <Badge tone="neutral" text="Menunggu" />}
              </Column>
            </Columns>
            <Text size="xsmall" tone="tertiary">Upload: {audioUploadStatus || "pending"} · Penempatan: {audioAddStatus || "pending"}</Text>
          </Rows>
        </Box>
      )}
    </Rows>
  );
}
