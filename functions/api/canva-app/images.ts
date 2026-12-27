import { canvaAppJson, canvaAppOptions, verifyCanvaAppUser, type CanvaAppEnv } from "../../lib/canva-app-auth";

type RenderedImage = {
  id: string;
  sceneId: number;
  shotId: string;
  assetId: string;
  jobId: string;
  imageUrl: string;
  createdAt: string;
  expiresAt: string;
};

export const onRequestOptions: PagesFunction<CanvaAppEnv> = ({ request, env }) => canvaAppOptions(request, env);

export const onRequestGet: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503, request, env);
  const user = await verifyCanvaAppUser(request, env);
  if (!user) return canvaAppJson({ error: "Hubungkan Canva ke Share Apa Aja Studio terlebih dahulu." }, 401, request, env);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ error: "Penyimpanan Preview belum dikonfigurasi." }, 503, request, env);

  try {
    const connection = await env.CANVA_APP_IMAGES.get(`connection:${user.brandId}:${user.userId}`);
    if (!connection) return canvaAppJson({ error: "Koneksi ke Share Apa Aja Studio sudah diputus. Hubungkan kembali untuk melihat gambar." }, 401, request, env);
    const prefix = `rendered-image:${user.brandId}:${user.userId}:`;
    const listed = await env.CANVA_APP_IMAGES.list({ prefix, limit: 100 });
    const records = await Promise.all(listed.keys.map(async (key) => {
      const value = await env.CANVA_APP_IMAGES!.get<RenderedImage>(key.name, "json");
      return value;
    }));
    const now = Date.now();
    const images = records
      .filter((item): item is RenderedImage => Boolean(item && item.id && item.shotId && item.imageUrl && Date.parse(item.expiresAt) > now))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return canvaAppJson({
      images,
      storageReady: true,
      hasMore: !listed.list_complete,
      message: images.length ? `${images.length} gambar Fase 4 tersedia.` : "Belum ada gambar Fase 4 yang tersinkron. Render gambar di Fase 4 setelah koneksi Canva aktif.",
    }, 200, request, env);
  } catch {
    return canvaAppJson({ error: "Daftar gambar Fase 4 gagal dibaca dari penyimpanan Preview." }, 500, request, env);
  }
};
