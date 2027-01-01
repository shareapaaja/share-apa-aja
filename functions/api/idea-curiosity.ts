interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
}
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const CATEGORIES: Record<string, { label: string; brief: string; examples: string[] }> = {
  "misteri-sehari-hari": { label: "Misteri Kehidupan Sehari-hari", brief: "kejadian tubuh dan benda yang sering dialami tetapi jarang dipahami", examples: ["Kenapa nyamuk kadang tetap bergerak setelah terkena semprotan?", "Kenapa kita merasa seperti jatuh sesaat sebelum tertidur?", "Kenapa jari keriput setelah lama terkena air?"] },
  "cara-kerja-benda": { label: "Cara Kerja Benda & Teknologi", brief: "mekanisme alat rumah tangga, mesin, perangkat, dan teknologi sederhana", examples: ["Bagaimana rice cooker tahu nasi sudah matang?", "Bagaimana kulkas memindahkan panas keluar dari ruang penyimpanan?", "Bagaimana layar sentuh mendeteksi sentuhan jari?"] },
  "tubuh-manusia": { label: "Tubuh Manusia", brief: "otak, saraf, organ, refleks, tidur, rasa sakit, dan respons tubuh", examples: ["Kenapa tubuh tersentak saat hampir tertidur?", "Kenapa benturan pada testis bisa terasa sangat menyakitkan?", "Kenapa kita bisa cegukan tanpa sengaja?"] },
  "sains-sekitar": { label: "Sains di Sekitar Kita", brief: "fisika, kimia, biologi, cuaca, suara, cahaya, dan fenomena alam", examples: ["Kenapa langit senja berwarna jingga?", "Kenapa es mengapung di atas air?", "Bagaimana petir terbentuk di dalam awan?"] },
  "hewan-alam": { label: "Hewan & Keajaiban Alam", brief: "perilaku hewan, adaptasi, tumbuhan, ekosistem, dan fenomena alam", examples: ["Kenapa cicak bisa berjalan di dinding?", "Bagaimana kelelawar mengetahui arah dalam gelap?", "Kenapa kucing bisa mendarat dengan kaki?"] },
  "mitos-fakta": { label: "Mitos vs Fakta", brief: "klaim populer yang perlu diperiksa, miskonsepsi sains, kesehatan, dan teknologi", examples: ["Benarkah manusia hanya memakai 10 persen otaknya?", "Apakah menelan permen karet membuatnya tinggal di perut selama bertahun-tahun?", "Benarkah petir tidak pernah menyambar tempat yang sama dua kali?"] },
  "fakta-ekstrem": { label: "Fakta Ekstrem & Perbandingan", brief: "fenomena langka, batas kemampuan tubuh, ukuran, skala, dan perbandingan yang bisa diverifikasi", examples: ["Seberapa kuat tekanan gigitan hewan dibanding tekanan manusia?", "Seberapa cepat saraf mengirimkan sinyal rasa sakit?", "Mengapa suara tertentu bisa membuat tubuh merinding?"] }
};
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max = 700): string { return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max) : ""; }
function extract(raw: any): any {
  const value = raw?.response ?? raw?.choices?.[0]?.message?.content ?? raw?.generated_text ?? raw?.output_text;
  if (value && typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value !== "string") throw new Error("Respons AI kosong.");
  const text = value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(text); } catch {
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(text.slice(start, end + 1));
    throw new Error("Respons AI bukan JSON valid.");
  }
}
function fallbackIdeas(category: string, focus: string) {
  const config = CATEGORIES[category];
  return config.examples.map((title, index) => ({
    id: category + "-starter-" + (index + 1), title: focus ? title.replace(/\?$/, "") + " dalam konteks " + focus + "?" : title,
    hook: title, summary: "Topik explainer yang dekat dengan pengalaman penonton. Telusuri mekanisme penyebabnya, contoh yang mudah divisualisasikan, serta batas penjelasan yang didukung sumber tepercaya.",
    format: "Curiosity explainer", reason: "Ide dasar kategori; fakta dan rincian ilmiah wajib diverifikasi sebelum penulisan naskah.",
    visualPotential: "Demonstrasi sederhana, ilustrasi mekanisme, atau animasi penampang.", factCheckFocus: "Cari sumber primer atau lembaga ahli; hindari klaim angka tanpa rujukan.",
    score: 80 - index * 3, categoryLabel: config.label, source: "Curiosity Engine · ide dasar", verificationStatus: "needs_research"
  }));
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
  let requestedCategory = "";
  let requestedFocus = "";
  try {
    const body = await request.json() as { category?: string; focus?: string; count?: number };
    const category = clean(body.category, 80);
    const focus = clean(body.focus, 120);
    requestedCategory = category;
    requestedFocus = focus;
    const config = CATEGORIES[category];
    if (!config) return json({ error: "Kategori curiosity tidak dikenal." }, 400);
    const count = Math.max(4, Math.min(10, Number(body.count) || 8));
    if (!env.AI) return json({ ideas: fallbackIdeas(category, focus), source: "curated_fallback", fallbackUsed: true, category: config.label, message: "AI belum tersedia; ide dasar kategori ditampilkan." });
    const prompt = [
      "Buat daftar ide video edukasi pendek untuk audiens umum Indonesia.",
      "Kategori: " + config.label + ". Cakupan: " + config.brief + ".",
      focus ? "Fokus tambahan pengguna: " + focus : "Jangan terpaku berita atau hashtag viral; cari pertanyaan evergreen yang membuat orang penasaran.",
      "Contoh arah yang disukai: " + config.examples.join(" | "),
      "Buat tepat " + count + " ide yang beragam dan tidak saling mengulang.",
      "Setiap judul berupa satu pertanyaan spesifik yang natural, bukan topik umum. Utamakan pola kenapa, bagaimana, apa yang terjadi ketika, atau benarkah.",
      "Jangan mengarang angka sensasional, klaim medis, perbandingan ekstrem, atau jawaban ilmiah. Jika pertanyaan mengandung klaim populer, tandai sebagai hal yang harus diuji.",
      "Setiap ide harus punya nilai pengetahuan jelas dan potensi visual yang bisa dibuat sebagai animasi/ilustrasi.",
      "Keluarkan JSON valid saja: {\"ideas\":[{\"title\":\"...\",\"hook\":\"...\",\"summary\":\"...\",\"format\":\"...\",\"reason\":\"...\",\"visualPotential\":\"...\",\"factCheckFocus\":\"...\"}]}",
    ].join("\n");
    const result = await env.AI.run(MODEL, {
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: "Anda adalah editor sains populer dan penemu ide explainer. Rasa ingin tahu harus kuat, tetapi jangan mengarang fakta. Keluarkan JSON valid saja." },
        { role: "user", content: prompt }
      ],
      response_format: { type: "json_object" }, max_tokens: 2200, temperature: 0.72, top_p: 0.9
    });
    const parsed = extract(result);
    const rawIdeas = Array.isArray(parsed.ideas) ? parsed.ideas : [];
    const seen = new Set<string>();
    const ideas = rawIdeas.slice(0, count).map((item: any, index: number) => {
      const title = clean(item?.title, 180);
      const key = title.toLocaleLowerCase("id-ID");
      if (!title || seen.has(key)) return null;
      seen.add(key);
      return {
        id: category + "-ai-" + index, title, hook: clean(item?.hook, 260) || title,
        summary: clean(item?.summary, 700), format: clean(item?.format, 80) || "Curiosity explainer",
        reason: clean(item?.reason, 350), visualPotential: clean(item?.visualPotential, 350),
        factCheckFocus: clean(item?.factCheckFocus, 350), score: Math.max(60, 95 - index * 3),
        categoryLabel: config.label, source: "Gemma · Curiosity Engine", verificationStatus: "needs_research"
      };
    }).filter(Boolean);
    if (ideas.length < 4) {
      const used = new Set(ideas.map((item: any) => item.title.toLocaleLowerCase("id-ID")));
      for (const item of fallbackIdeas(category, focus)) {
        if (!used.has(item.title.toLocaleLowerCase("id-ID"))) ideas.push(item);
        if (ideas.length >= 4) break;
      }
    }
    return json({ ideas: ideas.slice(0, count), source: "workers_ai", fallbackUsed: ideas.some((item: any) => item.source?.includes("ide dasar")), category: config.label, generatedAt: new Date().toISOString() });
  } catch (error) {
    if (CATEGORIES[requestedCategory]) return json({ ideas: fallbackIdeas(requestedCategory, requestedFocus), source: "curated_fallback", fallbackUsed: true, message: error instanceof Error ? error.message.slice(0, 180) : "AI gagal." });
    return json({ error: error instanceof Error ? error.message.slice(0, 240) : "Gagal menemukan ide." }, 500);
  }
};
