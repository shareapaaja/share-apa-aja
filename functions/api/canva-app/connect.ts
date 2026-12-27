import { authenticateCanvaAppUser, canvaAppJson, canvaAppOptions, type CanvaAppEnv } from "../../lib/canva-app-auth";

export const onRequestOptions: PagesFunction<CanvaAppEnv> = ({ request, env }) => canvaAppOptions(request, env);

export const onRequestPost: PagesFunction<CanvaAppEnv> = async ({ request, env }) => {
  if (!env.CANVA_APP_ID?.trim()) return canvaAppJson({ connected: false, code: "APP_ID_MISSING", error: "CANVA_APP_ID belum dikonfigurasi pada environment Preview." }, 503, request, env);
  if (!env.CANVA_APP_IMAGES) return canvaAppJson({ connected: false, code: "KV_BINDING_MISSING", error: "Penyimpanan koneksi Preview belum dikonfigurasi." }, 503, request, env);

  const auth = await authenticateCanvaAppUser(request, env);
  if (!auth.ok) {
    console.warn(JSON.stringify({ event: "canva_app_auth_rejected", route: "connect", code: auth.code }));
    return canvaAppJson({ connected: false, code: auth.code, error: auth.message }, 401, request, env);
  }

  try {
    await env.CANVA_APP_IMAGES.put(
      `connection:${auth.user.brandId}:${auth.user.userId}`,
      JSON.stringify({ connectedAt: new Date().toISOString(), appId: env.CANVA_APP_ID.trim() }),
      { expirationTtl: 30 * 24 * 60 * 60 },
    );
    return canvaAppJson({ connected: true, message: "Canva berhasil terhubung ke Share Apa Aja Studio." }, 200, request, env);
  } catch {
    console.error(JSON.stringify({ event: "canva_app_connection_store_failed" }));
    return canvaAppJson({ connected: false, code: "CONNECTION_STORE_FAILED", error: "Status koneksi tidak dapat disimpan. Coba lagi sebentar." }, 503, request, env);
  }
};
