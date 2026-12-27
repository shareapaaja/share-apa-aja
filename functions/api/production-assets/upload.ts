import { getCanvaSession, type CanvaEnv } from "../../lib/canva";
import {
  isAllowedAssetType,
  MAX_PRODUCTION_ASSET_BYTES,
  productionAssetJson,
  storeProductionAsset,
  type ProductionAssetEnv
} from "../../lib/production-assets";

type UploadEnv = CanvaEnv & ProductionAssetEnv;

export const onRequestPost: PagesFunction<UploadEnv> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return productionAssetJson({ error: "Origin tidak diizinkan." }, 403);
  }

  let refreshedCookie: string | undefined;
  try {
    const auth = await getCanvaSession(request, env);
    if (!auth.session) return productionAssetJson({ error: "Hubungkan Canva terlebih dahulu sebelum menyimpan aset produksi." }, 401);
    refreshedCookie = auth.setCookie;

    const url = new URL(request.url);
    const productionId = url.searchParams.get("productionId") || "";
    const assetType = url.searchParams.get("assetType") || "";
    const sourcePhase = Number(url.searchParams.get("sourcePhase") || 3);
    const filename = url.searchParams.get("filename") || "asset";
    const mimeType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    const allowedMime = /^(audio\/(mpeg|mp3|wav|x-wav|mp4|aac|ogg)|image\/(png|jpeg|webp)|video\/(mp4|webm|quicktime)|application\/json)$/;
    const contentLength = Number(request.headers.get("Content-Length") || 0);
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId) || !isAllowedAssetType(assetType) || !Number.isInteger(sourcePhase) || sourcePhase < 3 || sourcePhase > 6) {
      return productionAssetJson({ error: "Metadata produksi tidak valid." }, 400);
    }
    if (!allowedMime.test(mimeType)) return productionAssetJson({ error: "Format file tidak didukung." }, 415);
    if (contentLength > MAX_PRODUCTION_ASSET_BYTES) return productionAssetJson({ error: "Ukuran file melebihi 25 MB." }, 413);

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.byteLength || bytes.byteLength > MAX_PRODUCTION_ASSET_BYTES) {
      return productionAssetJson({ error: "File kosong atau melebihi batas 25 MB." }, 413);
    }
    const sceneId = url.searchParams.get("sceneId") || undefined;
    const shotId = url.searchParams.get("shotId") || undefined;
    const durationMs = Number(url.searchParams.get("durationMs") || 0) || undefined;
    const widthPx = Number(url.searchParams.get("widthPx") || 0) || undefined;
    const heightPx = Number(url.searchParams.get("heightPx") || 0) || undefined;
    const stored = await storeProductionAsset(env, {
      productionId,
      assetType,
      sourcePhase,
      sceneId,
      shotId,
      filename,
      mimeType,
      durationMs,
      widthPx,
      heightPx,
      sourceProvider: url.searchParams.get("sourceProvider") || "share-apa-aja-studio",
      sourceAssetId: url.searchParams.get("sourceAssetId") || undefined
    }, bytes);

    const response = productionAssetJson({
      stored: true,
      assetId: stored.id,
      storagePath: stored.storagePath,
      signedUrl: stored.signedUrl,
      signedUrlExpiresIn: stored.expiresIn,
      checksumSha256: stored.checksumSha256
    }, 201);
    if (refreshedCookie) response.headers.set("Set-Cookie", refreshedCookie);
    return response;
  } catch (error) {
    const response = productionAssetJson({
      error: error instanceof Error ? error.message : "Aset gagal disimpan ke Supabase."
    }, 502);
    if (refreshedCookie) response.headers.set("Set-Cookie", refreshedCookie);
    return response;
  }
};
