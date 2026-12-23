interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max: number): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function extractJson(result: any): any {
  const raw = typeof result?.response === "string" ? result.response : typeof result?.choices?.[0]?.message?.content === "string" ? result.choices[0].message.content : "";
  if (!raw) throw new Error("AI tidak mengembalikan hasil yang dapat dibaca.");
  const text = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  try { return JSON.parse(text); } catch {
    const first = text.indexOf("{"), last = text.lastIndexOf("}");
    if (first >= 0 && last > first) return JSON.parse(text.slice(first, last + 1));
    throw new Error("Format analisis AI tidak valid.");
  }
}
function asString(value: unknown, max = 1200): string { return clean(value, max); }
function asStringArray(value: unknown, maxItems = 8): string[] {
  return Array.isArray(value) ? value.slice(0, maxItems).map((item) => clean(item, 500)).filter(Boolean) : [];
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview." }, 503);
  let body: any;
  try {
    const raw = await request.text();
    if (raw.length > 16000) return json({ error: "Data sumber terlalu besar. Ringkas sumber sebelum dianalisis." }, 413);
    body = JSON.parse(raw);
  } catch { return json({ error: "Format permintaan tidak valid." }, 400); }
  const idea = body?.idea || {};
  const sourceText = clean(body?.sourceText, 9000);
  const title = clean(idea.title, 300);
  if (!title) return json({ error: "Pilih ide terlebih dahulu." }, 400);
  const source = {
    title,
    summary: clean(idea.summary, 5000),
    hook: clean(idea.hook, 1000),
    sourceType: clean(idea.sourceType, 30),
    category: clean(idea.category, 120),
    publisher: clean(idea.source, 300),
    publishedAt: clean(idea.publishedAt, 100),
    sourceUrl: clean(idea.sourceUrl, 1000),
    articleUrl: clean(idea.evidenceUrl, 1000),
    hashtag: clean(idea.hashtag, 120),
    trendScore: Number.isFinite(Number(idea.score)) ? Number(idea.score) : null,
    trendPeriod: clean(idea.trendPeriod, 100),
    trendEvidence: clean(idea.reason, 1000),
  };
  const prompt = `Anda adalah Creative Producer, News Strategist, dan Story Researcher untuk konten pendek TikTok/Reels/Shorts bagi audiens Indonesia.
Tugas: bedah bahan mentah dan hasilkan CREATIVE BRIEF untuk AI Story Engine (Fase 2). Target durasi ${Math.max(15, Math.min(900, Math.round(Number(body.durationSeconds) || 120)))} detik. Ini hanya analisis ide, BUKAN naskah narasi, VO, storyboard, shot list, atau arahan produksi.

SUMBER / IDE MENTAH:
${JSON.stringify(source)}

TEKS SUMBER TAMBAHAN YANG DITEMPEL PENGGUNA (jika tersedia):
${sourceText || "Tidak ada teks artikel lengkap yang ditempel. Analisis wajib dibatasi pada judul dan ringkasan di atas."}

ATURAN FAKTA:
- Perlakukan judul, ringkasan, hook, metadata, dan teks sumber tambahan yang ditempel pengguna sebagai satu-satunya informasi yang benar-benar tersedia. Jika teks tambahan kosong, batasi analisis pada judul/ringkasan. URL hanyalah referensi; jangan mengaku sudah membaca isi halaman dari URL.
- Pisahkan fakta yang dinyatakan sumber, klaim narasumber, interpretasi, dugaan, prediksi, dan hal yang belum diketahui.
- Jangan mengarang angka, tanggal, kutipan, kronologi, identitas, motif, penyebab, dampak, konflik, atau solusi.
- Jika ringkasan terlalu tipis, katakan keterbatasan bukti dan tandai hal yang wajib diverifikasi. Jangan mengisi celah dengan asumsi.
- Jika sourceType adalah trend, perlakukan sebagai sinyal tren/topik, bukan berita terverifikasi. Jangan mengklaim tren TikTok membuktikan fakta tentang topik tersebut.

PRINSIP ANALISIS:
1. SO WHAT: cari dampak konkret pada dompet, pekerjaan, waktu, keselamatan, kesehatan, pendidikan, lingkungan, atau keseharian masyarakat Indonesia. Pilih hanya dampak yang didukung sumber. Jika tak ada, katakan relevansi personal rendah/terbatas.
2. EMOSI: pilih satu emosi dominan dan maksimal dua pendukung. Rekomendasikan tepat tiga sifat gaya bahasa untuk Fase 2. Jangan memaksakan sensasi.
3. KONFLIK: cari ketegangan faktual seperti janji vs realitas, ekspektasi vs fakta, kebijakan vs dampak, kemajuan vs risiko, atau kepentingan berbeda. Jika tidak ada konflik kuat, gunakan misteri/pertanyaan faktual. Jangan menciptakan konflik palsu.
4. OPEN LOOP: rumuskan satu pertanyaan spesifik yang dapat dijawab dari bukti tersedia atau setelah verifikasi yang jelas. Jangan menjanjikan jawaban yang tidak ada.
5. AUDIENCE VALUE: pilih nilai utama seperti pengetahuan, pemahaman, kesadaran risiko, informasi praktis, perspektif baru, atau inspirasi. Jangan menjanjikan manfaat yang tidak diberikan sumber.
6. SOLUSI: bedakan tindakan resmi dari saran praktis. Jika tidak ada langkah yang relevan, jelaskan bahwa nilai berita adalah pemahaman, bukan solusi.

KELUARAN JSON VALID SAJA. Gunakan struktur persis berikut:
{
 "workingTitle": "maksimal 7 kata",
 "coreAngle": "1-2 kalimat: sudut cerita, alasan audiens Indonesia perlu peduli, dan nilai yang diperoleh",
 "personalImpact": {
   "directImpact": "dampak konkret atau alasan dampak belum dapat dipastikan",
   "mostAffected": "kelompok paling terdampak atau belum diketahui",
   "relevance": "Tinggi | Sedang | Rendah",
   "evidenceBasis": "fakta sumber yang menjadi dasar penilaian"
 },
 "emotion": {
   "primary": "satu emosi dominan",
   "supporting": ["maksimal dua emosi"],
   "styleWords": ["tepat tiga kata sifat"],
   "reason": "alasan pemilihan"
 },
 "conflictMap": {
   "incitingIncident": "fakta pemicu atau Belum cukup informasi",
   "expectation": "ekspektasi/kondisi awal atau Belum cukup informasi",
   "development": "perkembangan/komplikasi atau Belum cukup informasi",
   "gap": "kontras faktual atau Belum cukup informasi",
   "payoff": "perubahan pemahaman yang dapat dicapai tanpa menambah fakta"
 },
 "openLoop": "satu pertanyaan utama yang akan dibayar di akhir cerita",
 "hooks": [
   {"type":"Fakta Mengejutkan / Angka","text":"satu kalimat hook faktual"},
   {"type":"Dampak Langsung","text":"satu kalimat hook"},
   {"type":"Kontras / Ironi / Pertanyaan","text":"satu kalimat hook"}
 ],
 "bestHookIndex": 0,
 "audienceValue": "nilai utama yang didapat penonton",
 "practicalValue": {
   "steps": ["langkah antisipasi yang relevan atau kosong jika tidak ada"],
   "classification": "Rekomendasi resmi | Analisis praktis | Tidak ada tindakan khusus",
   "note": "jelaskan batasan dan dasar saran"
 },
 "handoff": {
   "factsToPreserve": ["fakta utama yang wajib dipertahankan"],
   "claimsToAvoid": ["klaim yang tidak boleh dibuat"],
   "conflictToDevelop": "konflik utama untuk dikembangkan Fase 2",
   "emotionalDirection": "arah emosi dan gaya bahasa",
   "openLoopToPay": "pertanyaan yang wajib dijawab",
   "payoff": "hasil pemahaman yang harus dicapai",
   "verifyBeforeScript": ["informasi yang masih perlu diverifikasi"]
 },
 "warnings": ["peringatan keterbatasan sumber, maksimal 6"]
}

Pastikan tiga hook benar-benar berbeda pendekatannya, ringkas, mudah dipahami sekali dengar, dan tidak clickbait. bestHookIndex harus 0, 1, atau 2. Jangan mengulang informasi yang sama pada semua bagian. Bila sumber tidak cukup, isi dengan 'Belum cukup informasi' dan warnings yang jelas.`;
  try {
    const result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: "Anda analis editorial yang teliti. Akurasi lebih penting daripada sensasi. Keluarkan JSON valid saja." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: 2600,
      temperature: 0.25,
      top_p: 0.8,
    });
    const raw = extractJson(result);
    const brief = {
      workingTitle: asString(raw.workingTitle, 200) || title,
      coreAngle: asString(raw.coreAngle, 1000),
      personalImpact: {
        directImpact: asString(raw.personalImpact?.directImpact),
        mostAffected: asString(raw.personalImpact?.mostAffected, 500),
        relevance: ["Tinggi","Sedang","Rendah"].includes(raw.personalImpact?.relevance) ? raw.personalImpact.relevance : "Rendah",
        evidenceBasis: asString(raw.personalImpact?.evidenceBasis),
      },
      emotion: {
        primary: asString(raw.emotion?.primary, 100),
        supporting: asStringArray(raw.emotion?.supporting, 2),
        styleWords: asStringArray(raw.emotion?.styleWords, 3).slice(0, 3),
        reason: asString(raw.emotion?.reason),
      },
      conflictMap: {
        incitingIncident: asString(raw.conflictMap?.incitingIncident),
        expectation: asString(raw.conflictMap?.expectation),
        development: asString(raw.conflictMap?.development),
        gap: asString(raw.conflictMap?.gap),
        payoff: asString(raw.conflictMap?.payoff),
      },
      openLoop: asString(raw.openLoop),
      hooks: Array.isArray(raw.hooks) ? raw.hooks.slice(0,3).map((hook: any) => ({ type: asString(hook?.type,100), text: asString(hook?.text,500) })) : [],
      bestHookIndex: Number.isInteger(raw.bestHookIndex) && raw.bestHookIndex >= 0 && raw.bestHookIndex <= 2 ? raw.bestHookIndex : 0,
      audienceValue: asString(raw.audienceValue),
      practicalValue: {
        steps: asStringArray(raw.practicalValue?.steps, 5),
        classification: asString(raw.practicalValue?.classification,100),
        note: asString(raw.practicalValue?.note),
      },
      handoff: {
        factsToPreserve: asStringArray(raw.handoff?.factsToPreserve, 8),
        claimsToAvoid: asStringArray(raw.handoff?.claimsToAvoid, 8),
        conflictToDevelop: asString(raw.handoff?.conflictToDevelop),
        emotionalDirection: asString(raw.handoff?.emotionalDirection),
        openLoopToPay: asString(raw.handoff?.openLoopToPay),
        payoff: asString(raw.handoff?.payoff),
        verifyBeforeScript: asStringArray(raw.handoff?.verifyBeforeScript, 8),
      },
      warnings: asStringArray(raw.warnings, 6),
    };
    if (!brief.coreAngle || !brief.openLoop || brief.hooks.length !== 3) return json({ error: "Analisis belum lengkap. Coba jalankan kembali." }, 502);
    return json({ brief, model: MODEL });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Analisis ide gagal." }, 502);
  }
};
