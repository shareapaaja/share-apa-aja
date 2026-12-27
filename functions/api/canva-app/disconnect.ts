import { authenticateCanvaAppUser, canvaAppJson, canvaAppOptions, type CanvaAppEnv } from "../../lib/canva-app-auth";

export const onRequestOptions: PagesFunction<CanvaAppEnv> = ({ request, env }) => canvaAppOptions(request, env);

export const onRequestPost: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ disconnected: false, code: "APP_ID_MISSING", error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503, request, env);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ disconnected: false, code: "KV_BINDING_MISSING", error: "Penyimpanan koneksi Preview belum dikonfigurasi." }, 503, request, env);

  const auth = await authenticateCanvaAppUser(request, env);
  if (!auth.ok) {
    console.warn(JSON.stringify({ event: "canva_app_auth_rejected", route: "disconnect", code: auth.code }));
    return canvaAppJson({ disconnected: false, code: auth.code, error: auth.message }, 401, request, env);
  }

  try {
    const user = auth.user;
    await env.CANVA_APP_IMAGES.delete(`connection:${user.brandId}:${user.userId}`);

    const prefix = `rendered-image:${user.brandId}:${user.userId}:`;
    let cursor: string | undefined;
    let deleted = 0;
    do {
      const page = await env.CANVA_APP_IMAGES.list({ prefix, limit: 1000, cursor });
      await Promise.all(page.keys.map((key) => env.CANVA_APP_IMAGES!.delete(key.name)));
      deleted += page.keys.length;
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);

    return canvaAppJson({
      disconnected: true,
      deletedImageRecords: deleted,
      message: "Koneksi ke Share Apa Aja Studio telah diputuskan dan metadata gambar akun ini dibersihkan.",
    }, 200, request, env);
  } catch {
    console.error(JSON.stringify({ event: "canva_app_disconnect_cleanup_failed" }));
    return canvaAppJson({ disconnected: false, code: "DISCONNECT_CLEANUP_FAILED", error: "Koneksi berhasil diminta untuk diputus, tetapi pembersihan metadata belum selesai. Coba lagi." }, 500, request, env);
  }
};
