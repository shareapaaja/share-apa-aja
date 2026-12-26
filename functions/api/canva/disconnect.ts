import { canvaSessionCookieName, clearCookie, json, type CanvaEnv } from "../../lib/canva";
export const onRequestPost: PagesFunction<CanvaEnv> = async () => new Response(JSON.stringify({ disconnected: true }), { status: 200, headers: { "content-type": "application/json", "cache-control": "no-store", "Set-Cookie": clearCookie(canvaSessionCookieName()) } });
