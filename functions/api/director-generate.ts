interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const PACING = new Set(["Cepat", "Sedang", "Melambat", "Jeda Tahan"]);
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}

async function readLimitedText(response: { headers: Headers; body: ReadableStream<Uint8Array> | null }, maxBytes: number): Promise<string> {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel();
    throw new Error("Permintaan melewati batas ukuran.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Permintaan melewati batas ukuran.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
function clean(value: unknown, max: number): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function parseJson(result: any): any {
  const raw = typeof result?.response === "string" ? result.response : typeof result?.choices?.[0]?.message?.content === "string" ? result.choices[0].message.content : "";
  if (!raw) throw new Error("AI tidak mengembalikan JSON yang dapat dibaca.");
  const text = raw.replace(/^\uFEFF/, "").replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try { return JSON.parse(text); }
  catch { const first = text.indexOf("{"), last = text.lastIndexOf("}"); if (first >= 0 && last > first) return JSON.parse(text.slice(first, last + 1)); throw new Error("Format hasil AI tidak valid."); }
}
function validateScenes(value: any, source: string, totalSeconds: number): { scenes: any[]; error?: string } {
  if (!Array.isArray(value) || value.length === 0) return { scenes: [], error: "Director harus menghasilkan minimal satu scene." };
  const scenes = value.map((scene: any, index: number) => ({
    sceneNumber: Number(scene?.sceneNumber), phase: Number(scene?.phase), durationSeconds: Number(scene?.durationSeconds),
    voText: typeof scene?.voText === "string" ? scene.voText : "", intent: clean(scene?.intent, 700),
    visualStrategy: clean(scene?.visualStrategy, 900), focus: clean(scene?.focus, 500), pacing: clean(scene?.pacing, 30),
  }));
  if (scenes.some((scene: any, index: number) => scene.sceneNumber !== index + 1 || !Number.isInteger(scene.phase) || scene.phase < 1 || scene.phase > 5 || !Number.isFinite(scene.durationSeconds) || scene.durationSeconds <= 0 || !scene.voText || !scene.intent || !scene.visualStrategy || !scene.focus || !PACING.has(scene.pacing))) return { scenes: [], error: "Struktur scene belum lengkap atau urutannya tidak valid." };
  if (scenes.some((scene: any, index: number) => index > 0 && scene.phase < scenes[index - 1].phase)) return { scenes: [], error: "Urutan babak pada scene tidak konsisten." };
  if (new Set(scenes.map((scene: any) => scene.phase)).size !== 5) return { scenes: [], error: "Seluruh lima babak naskah harus terwakili." };
  if (scenes.map((scene: any) => scene.voText).join("") !== source) return { scenes: [], error: "Zero-Edit Rule gagal: potongan VO tidak identik dengan naskah sumber. Silakan generate ulang." };

  // Treat model durations as pacing weights, then normalize them deterministically.
  // Allocation uses 0.1-second units so the scene count is not tied to whole seconds.
  const totalUnits = Math.round(totalSeconds * 10);
  if (scenes.length > totalUnits) return { scenes: [], error: "Jumlah scene terlalu banyak untuk durasi timeline yang tersedia." };
  const weights = scenes.map((scene: any) => scene.durationSeconds);
  const weightTotal = weights.reduce((sum: number, value: number) => sum + value, 0);
  const distributable = totalUnits - scenes.length;
  const rawShares = weights.map((weight: number) => distributable * weight / weightTotal);
  const wholeShares = rawShares.map((share: number) => Math.floor(share));
  let remainder = distributable - wholeShares.reduce((sum: number, value: number) => sum + value, 0);
  const order = rawShares.map((share: number, index: number) => ({ index, fraction: share - wholeShares[index] }))
    .sort((a: any, b: any) => b.fraction - a.fraction);
  for (let i = 0; i < remainder; i++) wholeShares[order[i].index] += 1;
  const normalized = scenes.map((scene: any, index: number) => ({
    ...scene,
    durationSeconds: (wholeShares[index] + 1) / 10,
  }));
  return { scenes: normalized };
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview. Periksa binding AI." }, 503);
  let body: any;
  try { const raw = await readLimitedText(request, 65000); body = JSON.parse(raw); }
  catch (error) {
    if (error instanceof Error && error.message.includes("melewati batas ukuran")) return json({ error: "Naskah terlalu besar untuk diproses." }, 413);
    return json({ error: "Format permintaan tidak valid." }, 400);
  }
  const script = typeof body?.script === "string" ? body.script : "";
  const durationSeconds = Number(body?.durationSeconds);
  const ideaTitle = clean(body?.ideaTitle, 300);
  if (!script.trim() || script.length > 22000) return json({ error: "Naskah VO wajib tersedia dan maksimal 22.000 karakter." }, 400);
  if (!Number.isFinite(durationSeconds) || Math.round(durationSeconds * 10) !== durationSeconds * 10 || durationSeconds < 15 || durationSeconds > 900) return json({ error: "Durasi harus antara 15 dan 900 detik dengan presisi maksimal 0,1 detik." }, 400);
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  const audioTimeline = Array.isArray(body?.audioTimeline) ? body.audioTimeline.map((item: any, index: number) => ({
    sceneId: Number(item?.sceneId), voText: typeof item?.voText === "string" ? item.voText : "",
    durationSeconds: Number(item?.durationSeconds), emotion: clean(item?.emotion, 40),
  })) : [];
  if (audioTimeline.length && (audioTimeline.length > 80 || audioTimeline.some((item: any, index: number) => item.sceneId !== index + 1 || !item.voText || !Number.isFinite(item.durationSeconds) || item.durationSeconds <= 0) || audioTimeline.map((item: any) => item.voText).join("") !== script)) {
    return json({ error: "Timeline audio tidak valid atau tidak identik dengan naskah sumber." }, 422);
  }
  const timelineDirective = audioTimeline.length
    ? "\\n\\nTIMELINE AUDIO TERKUNCI DARI FASE 3 (WAJIB):\\n" + JSON.stringify(audioTimeline) + "\\nBuat TEPAT satu scene visual untuk setiap scene audio di atas, dengan urutan dan voText yang sama persis. Jangan gabungkan atau pecah scene audio. durationSeconds setiap scene harus sama dengan durasi timeline scene audio (termasuk jeda). Scene visual harus sinkron dengan delivery emotion yang diberikan. Tetap beri phase 1..5 secara berurutan dan distribusikan secara logis."
    : "";
  // Word count is informational only; Director must adapt to the supplied script instead of rejecting it.
  const prompt = `BERTINDAK SEBAGAI SUTRADARA VIDEO PENDEK PROFESIONAL. Gabungkan pendekatan Alfred Hitchcock (pengaturan informasi, suspense, juxtaposition, show-don't-tell) dan Steven Spielberg (eye-trace, human scale, pengarahan emosi, pacing). Buat Scene Breakdown untuk panduan Storyboard Artist Fase 4 dari naskah VO yang ditempatkan pada timeline ${durationSeconds} detik. Jumlah kata sumber: ${words} (informasi saja, BUKAN syarat kelayakan).
IDE/JUDUL: ${ideaTitle || "Tidak diberikan"}

TIGA PENYESUAIAN SPESIFIK WAJIB:
1) ZERO-EDIT RULE: DILARANG mengubah, mengoreksi, meringkas, memparafrase, menambah, menghapus, atau mengulang satu kata pun dari naskah. Setiap voText harus berupa substring yang kontigu dari sumber, mempertahankan tanda baca, kapitalisasi, spasi, dan urutan persis. Jika semua voText digabungkan TANPA separator (join("")), hasilnya harus identik karakter demi karakter dengan naskah sumber.
2) BATAS TUGAS: Director hanya menentukan tujuan psikologis, strategi informasi/suspense/kontras, fokus perhatian/eye-trace, human scale, dan pacing. JANGAN menulis istilah teknis kamera (mis. ECU, close-up, whip pan, dolly, lens, aperture), instruksi framing/angle/movement, atau detail komposisi gambar. Itu tugas Cinematographer Fase 5 dan Storyboard Artist Fase 4. Director bukan pembuat storyboard.
3) RETENSI PERTENGAHAN: TENTUKAN SENDIRI jumlah scene yang paling tepat berdasarkan isi, ritme, perubahan informasi, emosi, dan panjang naskah. TIDAK ADA target, batas minimum, atau batas maksimum jumlah scene. Jangan memecah naskah secara berlebihan hanya untuk memperbanyak scene, dan jangan menggabungkan beat penting hanya demi mengurangi scene. Babak 3 (Fun & Games + Complications) harus dipecah menjadi beat dinamis sesuai kebutuhan narasi. Gunakan potongan lebih cepat untuk data/komplikasi dan tahan momen emosional/kejutan bila tepat.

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
Tentukan sendiri jumlah objek scene yang diperlukan; tidak ada batas jumlah scene. Setiap scene harus memiliki tujuan psikologis yang jelas dan durasi positif. Durasi dari AI adalah perkiraan pacing; server akan menormalkan proporsinya ke total timeline tepat ${durationSeconds} detik dengan presisi 0,1 detik. sceneNumber harus berurutan 1..N. phase harus 1..5 dan tidak boleh mundur. Semua lima babak wajib terwakili. Jumlah durationSeconds harus tepat ${durationSeconds}. Jangan sertakan markdown, komentar, pengantar, atau properti lain.
NASKAH VO SUMBER (JANGAN DIUBAH):
<VO_SCRIPT>
${script}
</VO_SCRIPT>`;
  try {
    const result = await env.AI.run(MODEL, { messages: [{ role: "system", content: "Kamu adalah AI Director Engine yang patuh pada kontrak output. Integritas teks sumber lebih penting daripada kreativitas. Jangan pernah menulis ulang VO." }, { role: "user", content: prompt }], max_tokens: 7000, temperature: 0.25, response_format: { type: "json_object" } });
    const parsed = parseJson(result);
    const checked = validateScenes(parsed?.scenes, script, durationSeconds);
    if (checked.error) return json({ error: checked.error, retryable: true }, 422);
    if (audioTimeline.length) {
      if (checked.scenes.length !== audioTimeline.length || checked.scenes.some((scene: any, index: number) => scene.voText !== audioTimeline[index].voText)) return json({ error: "Director belum mempertahankan batas scene audio Fase 3. Generate ulang agar visual sinkron dengan VO." }, 422);
      checked.scenes = checked.scenes.map((scene: any, index: number) => ({ ...scene, durationSeconds: audioTimeline[index].durationSeconds }));
    }
    return json({ scenes: checked.scenes, integrityVerified: true, totalSeconds: durationSeconds, sceneCount: checked.scenes.length, sourceWordCount: words, audioTimelineLocked: audioTimeline.length > 0 });
  } catch (error) { return json({ error: error instanceof Error ? error.message : "Director Engine gagal memproses naskah." }, 502); }
};
