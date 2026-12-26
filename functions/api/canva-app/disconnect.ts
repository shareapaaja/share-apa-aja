import { canvaAppJson, canvaAppOptions, verifyCanvaAppUser, type CanvaAppEnv } from "../../lib/canva-app-auth";

export const onRequestOptions = () => canvaAppOptions();

export const onRequestPost: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ disconnected: false, error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ disconnected: false, error: "Penyimpanan koneksi Preview belum dikonfigurasi." }, 503);
  const user = await verifyCanvaAppUser(request, env);
  if (!user) return canvaAppJson({ disconnected: false, error: "Identitas Canva tidak valid. Muat ulang aplikasi Canva lalu coba lagi." }, 401);
  await env.CANVA_APP_IMAGES.delete(`connection:${user.brandId}:${user.userId}`);
  return canvaAppJson({ disconnected: true, message: "Koneksi ke Share Apa Aja Studio telah diputuskan." });
};
