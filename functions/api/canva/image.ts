import { getCanvaSession, json, type CanvaEnv } from "../../lib/canva";
export const onRequestGet: PagesFunction<CanvaEnv> = async ({ request, env }) => {
  const jobId = new URL(request.url).searchParams.get("jobId") || "";
  if (!/^[A-Za-z0-9_-]{6,200}$/.test(jobId)) return json({ error: "Job ID tidak valid." }, 400);
  try {
    const { session, setCookie } = await getCanvaSession(request, env);
    if (!session) return json({ error: "Hubungkan Canva terlebih dahulu." }, 401);
    const jobResponse = await fetch(`https://api.canva.com/rest/v1/image-generations/${encodeURIComponent(jobId)}`, { headers: { Authorization: `Bearer ${session.accessToken}` } });
    const jobPayload = await jobResponse.json() as any;
    const imageUrl = jobPayload.job?.result?.image?.url;
    if (!jobResponse.ok || !imageUrl || jobPayload.job?.status !== "success") return json({ error: "Gambar Canva belum siap diunduh." }, 409);
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) return json({ error: "File gambar Canva tidak dapat diambil." }, 502);
    const headers = new Headers({ "content-type": imageResponse.headers.get("content-type") || "image/png", "cache-control": "private, max-age=300", "content-disposition": `attachment; filename="share-apa-aja-${jobId}.png"`, "x-content-type-options": "nosniff" });
    if (setCookie) headers.set("Set-Cookie", setCookie);
    return new Response(imageResponse.body, { status: 200, headers });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "File gambar tidak dapat disiapkan." }, 502);
  }
};
