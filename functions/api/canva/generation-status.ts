import { getCanvaSession, json, type CanvaEnv } from "../../lib/canva";
export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  const jobId = new URL(request.url).searchParams.get("jobId") || "";
  if (!/^[A-Za-z0-9_-]{6,200}$/.test(jobId)) return json({ error: "Job ID tidak valid." }, 400);
  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ error: "Hubungkan Canva terlebih dahulu." }, 401);
    const response = await fetch(`https://api.canva.com/rest/v1/image-generations/${encodeURIComponent(jobId)}`, { headers: { Authorization: `Bearer ${session.accessToken}` } });
    const payload = await response.json() as any;
    const headers = new Headers();
    if (setCookie) headers.set("Set-Cookie", setCookie);
    if (!response.ok) return json({ error: payload.message || "Status generation Canva gagal diperiksa." }, response.status, headers);
    const job = payload.job || payload;
    return json({ status: job.status, imageUrl: job.result?.image?.url || null, assetId: job.result?.image?.asset?.id || null, error: job.error?.message || null, errorCode: job.error?.code || null }, 200, headers);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Status Canva gagal diperiksa." }, 502);
  }
};
