import { canvaConfigured, clearCookie, getCanvaSession, json, writeCanvaSession, type CanvaEnv } from "../../lib/canva";
import { checkCanvaCapability } from "../../lib/canva";
export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  if (!canvaConfigured(env)) return json({ configured: false, connected: false, canGenerate: false, message: "Aplikasi Canva belum dikonfigurasi di Cloudflare Preview." });
  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ configured: true, connected: false, canGenerate: false, message: "Canva belum terhubung." });
    const capability = await checkCanvaCapability(session.accessToken);
    const headers = new Headers();
    if (setCookie) headers.set("Set-Cookie", setCookie);
    return json({ configured: true, connected: true, canGenerate: capability.canGenerate, capabilities: capability.capabilities, message: capability.canGenerate ? "Canva terhubung dan izin image_generation tersedia." : "Canva terhubung, tetapi akun belum memiliki kapabilitas image_generation." }, 200, headers);
  } catch (error) {
    return json({ configured: true, connected: false, canGenerate: false, message: error instanceof Error ? error.message : "Status Canva tidak dapat diverifikasi." });
  }
};
