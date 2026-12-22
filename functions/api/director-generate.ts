interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const PACING = new Set(["Cepat", "Sedang", "Melambat", "Jeda Tahan"]);
function getWordRange(seconds: number): { min: number; max: number } {
  const presets: Record<number, [number, number]> = { 30:[65,80],45:[95,115],60:[125,155],90:[190,230],120:[260,310],150:[325,385],180:[390,465],240:[520,620],300:[650,775] };
  const range = presets[seconds] || [Math.floor(seconds * 130 / 60), Math.ceil(seconds * 155 / 60)];
  return { min: range[0], max: range[1] };
}
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max: number): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function parseJson(result: any): any {
  const raw = typeof result?.response === "string" ? result.response : typeof result?.choices?.[0]?.message?.content === "string" ? result.choices[0].message.content : "";
  if (!raw) throw new Error("AI tidak mengembalikan JSON yang dapat dibaca.");
  const text = raw.replace(/^\uFEFF/, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try { return JSON.parse(text); }
  catch { const first = text.indexOf("{"), last = text.lastIndexOf("}"); if (first >= 0 && last > first) return JSON.parse(text.slice(first, last + 1)); throw new Error("Format hasil AI tidak valid."); }
}
function validateScenes(value: any, source: string, totalSeconds: number, minScenes: number, maxScenes: number): { scenes: any[]; error?: string } {
  if (!Array.isArray(value) || value.length < minScenes || value.length > maxScenes) return { scenes: [], error: `Director harus menghasilkan ${minScenes}–${maxScenes} scene untuk durasi ini.` };
  const scenes = value.map((scene: any, index: number) => ({
    sceneNumber: Number(scene?.sceneNumber), phase: Number(scene?.phase), durationSeconds: Number(scene?.durationSeconds),
    voText: typeof scene?.voText === "string" ? scene.voText : "", intent: clean(scene?.intent, 700),
    visualStrategy: clean(scene?.visualStrategy, 900), focus: clean(scene?.focus, 500), pacing: clean(scene?.pacing, 30),
  }));
  if (scenes.some((scene: any, index: number) => scene.sceneNumber !== index + 1 || !Number.isInteger(scene.phase) || scene.phase < 1 || scene.phase > 5 || !Number.isInteger(scene.durationSeconds) || scene.durationSeconds < 1 || !scene.voText || !scene.intent || !scene.visualStrategy || !scene.focus || !PACING.has(scene.pacing))) return { scenes: [], error: "Struktur scene belum lengkap atau urutannya tidak valid." };
  if (scenes.some((scene: any, index: number) => index > 0 && scene.phase < scenes[index - 1].phase)) return { scenes: [], error: "Urutan babak pada scene tidak konsisten." };
  if (new Set(scenes.map((scene: any) => scene.phase)).size !== 5) return { scenes: [], error: "Seluruh lima babak naskah harus terwakili." };
  if (scenes.reduce((sum: number, scene: any) => sum + scene.durationSeconds, 0) !== totalSeconds) return { scenes: [], error: `Total durasi scene harus tepat ${totalSeconds} detik.` };
  if (scenes.map((scene: any) => scene.voText).join("") !== source) return { scenes: [], error: "Zero-Edit Rule gagal: potongan VO tidak identik dengan naskah sumber. Silakan generate ulang." };
  return { scenes };
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview. Periksa binding AI." }, 503);
  let body: any;
  try { const raw = await request.text(); if (raw.length > 26000) return json({ error: "Naskah terlalu besar untuk diproses." }, 413); body = JSON.parse(raw); }
  catch { return json({ error: "Format permintaan tidak valid." }, 400); }
  const script = typeof body?.script === "string" ? body.script : "";
  const durationSeconds = Number(body?.durationSeconds);
  const ideaTitle = clean(body?.ideaTitle, 300);
  if (!script.trim() || script.length > 22000) return json({ error: "Naskah VO wajib tersedia dan maksimal 22.000 karakter." }, 400);
  if (!Number.isInteger(durationSeconds) || durationSeconds < 15 || durationSeconds > 900) return json({ error: "Durasi harus berupa bilangan bulat antara 15 dan 900 detik." }, 400);
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  const wordRange = getWordRange(durationSeconds);
  const minScenes = Math.min(18, durationSeconds);
  const maxScenes = Math.min(24, durationSeconds);
  if (words < wordRange.min * 0.8 || words > wordRange.max * 1.25) return json({ error: `Panjang naskah (${words} kata) tidak sesuai dengan target ${durationSeconds} detik. Kisaran acuan ${wordRange.min}–${wordRange.max} kata.` }, 400);
  const prompt = `BERTINDAK SEBAGAI SUTRADARA VIDEO PENDEK PROFESIONAL. Gabungkan pendekatan Alfred Hitchcock (pengaturan informasi, suspense, juxtaposition, show-don't-tell) dan Steven Spielberg (eye-trace, human scale, pengarahan emosi, pacing). Buat Scene Breakdown untuk panduan Storyboard Artist Fase 4 dari naskah VO berdurasi ${durationSeconds} detik. Target panjang narasi acuan ${wordRange.min}–${wordRange.max} kata.
IDE/JUDUL: ${ideaTitle || "Tidak diberikan"}

TIGA PENYESUAIAN SPESIFIK WAJIB:
1) ZERO-EDIT RULE: DILARANG mengubah, mengoreksi, meringkas, memparafrase, menambah, menghapus, atau mengulang satu kata pun dari naskah. Setiap voText harus berupa substring yang kontigu dari sumber, mempertahankan tanda baca, kapitalisasi, spasi, dan urutan persis. Jika semua voText digabungkan TANPA separator (join("")), hasilnya harus identik karakter demi karakter dengan naskah sumber.
2) BATAS TUGAS: Director hanya menentukan tujuan psikologis, strategi informasi/suspense/kontras, fokus perhatian/eye-trace, human scale, dan pacing. JANGAN menulis istilah teknis kamera (mis. ECU, close-up, whip pan, dolly, lens, aperture), instruksi framing/angle/movement, atau detail komposisi gambar. Itu tugas Cinematographer Fase 5 dan Storyboard Artist Fase 4. Director bukan pembuat storyboard.
3) RETENSI PERTENGAHAN: pecah naskah menjadi 18–24 scene; babak 3 (Fun & Games + Complications) harus dinamis dan tidak dibiarkan menjadi satu blok panjang. Gunakan potongan lebih cepat untuk data/komplikasi dan tahan momen emosional/kejutan bila tepat.

KERANGKA BABAK TETAP:
Babak 1: The Hook & Inciting Incident.
Babak 2: Relatable Setup & Desire.
Babak 3: Fun & Games + Complications.
Babak 4: All Is Lost + The Gap.
Babak 5: Final Image & Value Shift.
Pertahankan urutan narasi asli. Bagi setiap potongan kalimat dengan tujuan psikologis yang jelas.

PRINSIP HITCHCOCK:
- Tahan informasi kunci secara visual sebelum narator mengucapkannya hanya jika tidak menyesatkan dan tidak menyembunyikan bukti penting secara manipulatif.
- Benturkan janji vs fakta atau harapan vs realitas jika memang didukung isi naskah.
- Saat narasi menyebut angka/dampak, arahkan agar visual menunjukkan bukti konkret yang tersedia, bukan ilustrasi generik. Jangan mengarang bukti atau objek spesifik yang tidak didukung sumber.

PRINSIP SPIELBERG:
- Tentukan satu titik fokus perhatian utama untuk setiap scene agar eye-trace mengalir pada layar vertikal 9:16.
- Dekatkan isu besar ke pengalaman/simbol manusia yang akrab, tanpa menciptakan tokoh atau kejadian palsu.
- Gunakan pacing Cepat, Sedang, Melambat, atau Jeda Tahan. Data/komplikasi bisa 2–3 detik; momen emosional/kejutan boleh lebih lama. Total durasi harus tepat ${durationSeconds} detik.

OUTPUT WAJIB JSON VALID SAJA dengan bentuk:
{"scenes":[{"sceneNumber":1,"phase":1,"durationSeconds":4,"voText":"potongan naskah PERSIS","intent":"tujuan psikologis penonton","visualStrategy":"strategi Hitchcock/Spielberg yang relevan","focus":"satu fokus perhatian/eye-trace utama pada layar 9:16","pacing":"Cepat"}]}
Buat ${minScenes}–${maxScenes} objek scene. sceneNumber harus berurutan 1..N. phase harus 1..5 dan tidak boleh mundur. Semua lima babak wajib terwakili. Jumlah durationSeconds harus tepat ${durationSeconds}. Jangan sertakan markdown, komentar, pengantar, atau properti lain.
NASKAH VO SUMBER (JANGAN DIUBAH):
<VO_SCRIPT>
${script}
</VO_SCRIPT>`;
  try {
    const result = await env.AI.run(MODEL, { messages: [{ role: "system", content: "Kamu adalah AI Director Engine yang patuh pada kontrak output. Integritas teks sumber lebih penting daripada kreativitas. Jangan pernah menulis ulang VO." }, { role: "user", content: prompt }], max_tokens: 7000, temperature: 0.25, response_format: { type: "json_object" } });
    const parsed = parseJson(result);
    const checked = validateScenes(parsed?.scenes, script, durationSeconds, minScenes, maxScenes);
    if (checked.error) return json({ error: checked.error, retryable: true }, 422);
    return json({ scenes: checked.scenes, integrityVerified: true, totalSeconds: durationSeconds, sceneCount: checked.scenes.length, sourceWordCount: words });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Director Engine gagal memproses naskah." }, 502); }
};
