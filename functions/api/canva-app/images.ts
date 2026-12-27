import { authenticateCanvaAppUser, canvaAppJson, canvaAppOptions, type CanvaAppEnv } from "../../lib/canva-app-auth";
import { createProductionAssetSignedUrl, type ProductionAssetEnv } from "../../lib/production-assets";

type ImagesEnv = CanvaAppEnv & ProductionAssetEnv;
type RenderedImageRecord = {
  id: string;
  sceneId: number;
  shotId: string;
  assetId: string;
  jobId: string;
  storageAssetId?: string;
  storagePath?: string;
  imageUrl?: string;
  createdAt: string;
  expiresAt: string;
};

export const onRequestOptions: PagesFunction<ImagesEnv> = ({ request, env }) => canvaAppOptions(request, env);

export const onRequestGet: PagesFunction<ImagesEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ code: "APP_ID_MISSING", error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503, request, env);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ code: "KV_BINDING_MISSING", error: "Penyimpanan metadata Preview belum dikonfigurasi." }, 503, request, env);

  const auth = await authenticateCanvaAppUser(request, env);
  if (!auth.ok) {
    console.warn(JSON.stringify({ event: "canva_app_auth_rejected", route: "images", code: auth.code }));
    return canvaAppJson({ code: auth.code, error: auth.message }, 401, request, env);
  }

  try {
    const user = auth.user;
    const connection = await env.CANVA_APP_IMAGES.get(`connection:${user.brandId}:${user.userId}`);
    if (!connection) return canvaAppJson({ code: "CONNECTION_NOT_FOUND", error: "Koneksi ke Share Apa Aja Studio sudah diputus. Hubungkan kembali untuk melihat gambar." }, 401, request, env);

    const prefix = `rendered-image:${user.brandId}:${user.userId}:`;
    const listed = await env.CANVA_APP_IMAGES.list({ prefix, limit: 100 });
    const records = await Promise.all(listed.keys.map(async key => env.CANVA_APP_IMAGES!.get<RenderedImageRecord>(key.name, "json")));
    const now = Date.now();
    const valid = records
      .filter((item): item is RenderedImageRecord => Boolean(item && item.id && item.shotId && Date.parse(item.expiresAt) > now))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    const images = await Promise.all(valid.map(async item => {
      let imageUrl = item.imageUrl || "";
      if (item.storagePath) imageUrl = await createProductionAssetSignedUrl(env, item.storagePath, 3600);
      return {
        id: item.id,
        sceneId: item.sceneId,
        shotId: item.shotId,
        assetId: item.assetId,
        jobId: item.jobId,
        storageAssetId: item.storageAssetId,
        imageUrl,
        createdAt: item.createdAt,
        expiresAt: item.expiresAt
      };
    }));

    return canvaAppJson({
      images: images.filter(item => Boolean(item.imageUrl)),
      storageReady: true,
      hasMore: !listed.list_complete,
      message: images.length ? `${images.length} gambar Fase 4 tersedia dari arsip Supabase.` : "Belum ada gambar Fase 4 yang tersinkron. Render gambar di Fase 4 setelah koneksi Canva aktif."
    }, 200, request, env);
  } catch (error) {
    console.error(JSON.stringify({ event: "canva_app_images_read_failed", reason: error instanceof Error ? error.name : "unknown" }));
    return canvaAppJson({ code: "IMAGE_LIST_FAILED", error: "Daftar gambar Fase 4 gagal dibaca dari Supabase Storage atau metadata Preview." }, 500, request, env);
  }
};
