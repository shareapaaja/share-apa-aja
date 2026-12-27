import { canvaAppJson, canvaAppOptions, verifyCanvaAppUser, type CanvaAppEnv } from "../../lib/canva-app-auth";

export const onRequestOptions: PagesFunction<CanvaAppEnv> = ({ request, env }) => canvaAppOptions(request, env);

export const onRequestPost: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ connected: false, error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503, request, env);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ connected: false, error: "Penyimpanan koneksi Preview belum dikonfigurasi." }, 503, request, env);
  const user = await verifyCanvaAppUser(request, env);
  if (!user) return canvaAppJson({ connected: false, error: "Identitas Canva tidak valid. Muat ulang aplikasi Canva lalu coba lagi." }, 401, request, env);
  await env.CANVA_APP_IMAGES.put(`connection:${user.brandId}:${user.userId}`, JSON.stringify({ connectedAt: new Date().toISOString() }), { expirationTtl: 30 * 24 * 60 * 60 });
  return canvaAppJson({ connected: true, message: "Canva berhasil terhubung ke Share Apa Aja Studio." }, 200, request, env);
};
