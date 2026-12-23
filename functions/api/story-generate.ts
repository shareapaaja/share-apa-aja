interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const MAX_OUTPUT_TOKENS = 5000;
const PHASES = [
  { id: "phase-1", title: "The Hook & Inciting Incident", snyder: "Opening Image", mckee: "Inciting Incident", fn: "Opening Image menarik perhatian; Inciting Incident menetapkan nilai awal dan pemicu masalah." },
  { id: "phase-2", title: "Relatable Setup & Desire", snyder: "Save the Cat", mckee: "Object of Desire", fn: "Save the Cat membangun simpati; Object of Desire menetapkan tujuan yang jelas." },
  { id: "phase-3", title: "Fun & Games + Complications", snyder: "Fun & Games", mckee: "Progressive Complications", fn: "Fun & Games memenuhi janji cerita dengan tempo dinamis; Progressive Complications mengembangkan upaya dan hambatan bertahap." },
  { id: "phase-4", title: "All Is Lost + The Gap", snyder: "All Is Lost", mckee: "The Gap", fn: "All Is Lost menghadirkan titik terendah; The Gap memperlihatkan celah antara ekspektasi dan realitas." },
  { id: "phase-5", title: "Final Image & Value Shift", snyder: "Final Image", mckee: "Value Shift", fn: "Final Image mengontraskan pembukaan; Value Shift menunjukkan perubahan nilai menuju solusi atau akhir yang dipilih." },
] as const;
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function getWordRange(seconds: number): { min: number; max: number; target: number } {
  const presets: Record<number, [number, number]> = {
    30: [65, 80], 45: [95, 115], 60: [125, 155], 90: [190, 230],
    120: [260, 310], 150: [325, 385], 180: [390, 465],
    240: [520, 620], 300: [650, 775],
  };
  const range = presets[seconds] || [Math.floor(seconds * 130 / 60), Math.ceil(seconds * 155 / 60)];
  return { min: range[0], max: range[1], target: Math.round((range[0] + range[1]) / 2) };
}
function countWords(value: string): number {
  return value.trim().split(/\s+/).filter(Boolean).length;
}
function sentenceTokens(value: string): Set<string> {
  const stop = new Set(["yang","dan","atau","di","ke","dari","untuk","dengan","ini","itu","adalah","akan","telah","sudah","bisa","dapat","pada","oleh","sebagai","para","mereka","kita","kami","kamu","ia","dia","nya","tak","tidak","lebih","juga","karena","tetapi","namun","dalam","sebuah","satu","ada","saat","hingga","agar","tentang","apa","mengapa","bagaimana"]);
  return new Set(value.toLocaleLowerCase("id").replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((word) => word.length > 2 && !stop.has(word)));
}
function tokenSimilarity(a: string, b: string): number {
  const left = sentenceTokens(a), right = sentenceTokens(b);
  if (left.size < 4 || right.size < 4) return 0;
  let intersection = 0;
  for (const token of left) if (right.has(token)) intersection += 1;
  return intersection / (left.size + right.size - intersection);
}
function narrativeQualityIssues(sections: any[]): string[] {
  const sentences: Array<{ phase: number; text: string }> = [];
  sections.forEach((section, index) => {
    const parts = clean(section?.script, 12000).match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
    for (const part of parts) {
      const text = part.trim();
      if (countWords(text) >= 7) sentences.push({ phase: index + 1, text });
    }
  });
  const issues: string[] = [];
  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      if (sentences[i].phase === sentences[j].phase) continue;
      if (tokenSimilarity(sentences[i].text, sentences[j].text) >= 0.72) {
        issues.push("Gagasan/kalimat terlalu mirip antara fase " + sentences[i].phase + " dan fase " + sentences[j].phase + ".");
        break;
      }
    }
    if (issues.length >= 4) break;
  }
  const opening = sentences.filter((item) => item.phase === 1).slice(0, 2).map((item) => item.text).join(" ");
  const ending = sentences.filter((item) => item.phase === 5).slice(-2).map((item) => item.text).join(" ");
  if (opening && ending && tokenSimilarity(opening, ending) >= 0.48) issues.push("Penutup terlalu mirip dengan pembukaan dan belum memberi payoff atau perubahan pemahaman.");
  return [...new Set(issues)];
}
function validCurrentDraft(value: any): boolean {
  return !!value && Array.isArray(value.sections) && value.sections.length === 5 &&
    value.sections.every((section: any, index: number) => section?.id === PHASES[index].id && typeof section.script === "string" && section.script.length > 0);
}
function extractModelJson(result: any): any {
  const response = result?.response;
  if (typeof response === "string") { const text = response.replace(/^```(?:json)?\\s*/i, "").replace(/\\s*```$/, "").trim(); try { return JSON.parse(text); } catch { const first = text.indexOf("{"), last = text.lastIndexOf("}"); if (first >= 0 && last > first) return JSON.parse(text.slice(first, last + 1)); throw new Error("Model tidak mengembalikan JSON yang valid."); } }
  if (response && typeof response === "object") return response;
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") return JSON.parse(content);
  throw new Error("Model tidak mengembalikan JSON yang dapat dibaca.");
}
function getSections(parsed: any): any[] { if (Array.isArray(parsed?.sections)) return parsed.sections; if (Array.isArray(parsed?.phases)) return parsed.phases; if (parsed?.sections && typeof parsed.sections === "object") return PHASES.map((phase, index) => parsed.sections[phase.id] || parsed.sections["phase" + (index + 1)] || null); return PHASES.map((phase, index) => parsed?.[phase.id] || parsed?.["phase" + (index + 1)] || null); }
function normalizeSections(rawSections: any[], totalSeconds: number) {
  const weights = rawSections.map((section) => Math.max(1, Number(section?.duration) || 1));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const remainingSeconds = totalSeconds - PHASES.length;
  const quotas = weights.map((weight) => remainingSeconds * weight / totalWeight);
  const allocations = quotas.map((quota) => Math.floor(quota));
  let remainder = remainingSeconds - allocations.reduce((sum, value) => sum + value, 0);
  const priority = quotas.map((quota, index) => ({ index, fraction: quota - Math.floor(quota) })).sort((a, b) => b.fraction - a.fraction);
  for (let i = 0; i < remainder; i += 1) allocations[priority[i % priority.length].index] += 1;
  const durations = allocations.map((value) => value + 1);
  return PHASES.map((phase, index) => {
    const duration = durations[index];
    const raw = rawSections[index] || {};
    const rawSubBeats = Array.isArray(raw.subBeats) ? raw.subBeats.slice(0, 6) : [];
    const subCount = Math.max(1, Math.min(duration, rawSubBeats.length || 1));
    const baseSubDuration = Math.floor(duration / subCount);
    let subElapsed = 0;
    const subBeats = Array.from({ length: subCount }, (_, subIndex) => {
      const subDuration = subIndex === subCount - 1 ? duration - subElapsed : baseSubDuration;
      subElapsed += subDuration;
      return { id: phase.id + "-sub-" + (subIndex + 1), label: clean(rawSubBeats[subIndex]?.label, 100) || ("Pengembangan " + (subIndex + 1)), duration: subDuration };
    });
    return { id: phase.id, title: phase.title, duration, script: clean(raw.script, 12000), narrative: clean(raw.narrative, 1600), transition: clean(raw.transition, 1000), subBeats };
  });
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview. Periksa binding AI." }, 503);
  let body: any;
  try {
    const raw = await request.text();
    if (raw.length > 30000) return json({ error: "Permintaan terlalu besar." }, 413);
    body = JSON.parse(raw);
  } catch { return json({ error: "Format permintaan tidak valid." }, 400); }
  const mode = body?.mode === "revise-phase" ? "revise-phase" : body?.mode === "revise-script" ? "revise-script" : "generate";
  const idea = body?.idea || {};
  const ideaTitle = clean(idea.title, 300);
  if (!ideaTitle) return json({ error: "Ide cerita belum dipilih." }, 400);
  const ideaContext = {
    title: ideaTitle, hook: clean(idea.hook, 1000), summary: clean(idea.summary, 2400),
    sourceType: clean(idea.sourceType, 30),
    category: clean(idea.category, 100), hashtag: clean(idea.hashtag, 120),
    trendScore: Number.isFinite(Number(idea.score)) ? Number(idea.score) : null,
    source: clean(idea.source, 300), sourceUrl: clean(idea.sourceUrl, 800),
    evidenceUrl: clean(idea.evidenceUrl, 800), contextSource: clean(idea.contextSource, 300),
    contextUrl: clean(idea.contextUrl, 800),
    creativeBrief: idea.creativeBrief && typeof idea.creativeBrief === "object" ? JSON.stringify(idea.creativeBrief).slice(0, 9000) : "",
  };
  const totalSeconds = Math.round(Number(body.durationSeconds) || 120);
  if (mode === "generate" && (totalSeconds < 15 || totalSeconds > 900)) return json({ error: "Durasi harus antara 15 dan 900 detik." }, 400);
  if (mode !== "generate" && !validCurrentDraft(body.currentDraft)) return json({ error: "Data naskah revisi tidak lengkap atau urutan fase tidak valid." }, 400);
  if (mode === "revise-phase" && !PHASES.some((phase) => phase.id === body.targetPhaseId)) return json({ error: "Fase revisi tidak valid." }, 400);
  if (mode === "revise-script" && clean(body.currentScript, 24000).length < 35) return json({ error: "Naskah lengkap belum tersedia." }, 400);
  const revisionInstruction = clean(body.revisionInstruction, 1200);
  if (mode !== "generate" && revisionInstruction.length < 5) return json({ error: "Instruksi revisi terlalu singkat." }, 400);
  const wordRange = getWordRange(totalSeconds);
  const phaseWeights = [0.125, 0.167, 0.375, 0.208, 0.125];
  const phaseContract = PHASES.map((phase, index) => {
    const low = Math.round(wordRange.min * phaseWeights[index]);
    const high = Math.round(wordRange.max * phaseWeights[index]);
    return (index + 1) + ". " + phase.title + "\n- Blake Snyder: " + phase.snyder + "\n- Robert McKee: " + phase.mckee + "\n- Fungsi wajib: " + phase.fn + "\n- Alokasi kata indikatif: " + low + "–" + high + " kata.";
  }).join("\n");
  let userPrompt: string;
  if (mode === "generate") {
    const isNews = ideaContext.sourceType === "news" || !!ideaContext.evidenceUrl;
    userPrompt = "Buat naskah narasi TikTok berbahasa Indonesia berdasarkan ide dan informasi sumber yang diberikan. Mode input: " + (isNews ? "BERITA — gunakan hanya fakta yang tersedia dalam ringkasan/konteks sumber." : "IDE/TREN — buat explainer yang menarik tanpa mengklaimnya sebagai berita terkini.") + ". Target durasi tepat " + totalSeconds + " detik. Target panjang " + wordRange.min + "–" + wordRange.max + " kata (sasaran sekitar " + wordRange.target + " kata).\n\nIDE DAN KONTEKS SUMBER:\n" + JSON.stringify(ideaContext) +
      "\n\nCREATIVE BRIEF FASE 1 (jika tersedia):\n" + (ideaContext.creativeBrief || "Belum tersedia. Gunakan hanya konteks ide/sumber yang diberikan.") + "\nGunakan brief sebagai arahan editorial, bukan sumber fakta baru. Pertahankan fakta wajib, kembangkan konflik yang didukung sumber, ikuti emosi/gaya bahasa, tanam Open Loop, dan bayar payoff. Jika ada informasi yang perlu diverifikasi, jangan menyajikannya sebagai fakta. Jika brief bertentangan dengan sumber mentah, utamakan sumber mentah.\n\nKERANGKA LIMA FASE WAJIB (urutan dan fungsi tidak boleh diubah):\n" + phaseContract +
      "\n\nATURAN AUDIENS DAN GAYA BAHASA:\n- Target audiens pengguna TikTok Indonesia. Gunakan kalimat pendek, punchy, jelas, mudah dipahami sekali dengar, dan ritme narasi dinamis.\n- Analisis emosi topik terlebih dahulu: serius/kritis untuk kebijakan atau kriminal, antusias untuk teknologi/prestasi, empatik untuk tragedi, ringan tetapi kritis untuk isu viral, dan informatif untuk ekonomi. Jangan gunakan nada sensasional yang tidak pantas.\n- Gunakan kata ganti \"kamu\" secara alami saat dampak topik memang relevan bagi audiens; jangan memaksakannya di setiap kalimat.\n- Jangan membuka dengan salam, basa-basi, atau frasa generik seperti Halo guys.\n- Hasil akhir harus berupa satu narasi utuh yang mengalir, tanpa subjudul, label babak, nama teknik, instruksi visual, atau penjelasan metode.\n- Jika topik adalah berita, prioritaskan fakta inti, kronologi, pernyataan pihak terkait, dan dampak yang benar-benar didukung konteks. Jika bukan berita, gunakan gaya explainer/storytelling tanpa berpura-pura bahwa topik tersebut adalah peristiwa berita.\n\nATURAN LIMA FASE:\n- Fase 1: buka dengan fakta/anomali/keputusan paling kuat atau gambaran pembuka yang relevan. Tetapkan pemicu perubahan dan tanam satu pertanyaan Open Loop yang spesifik. Hook harus konkret, bukan pertanyaan generik.\n- Fase 2: bangun empati/keterhubungan dengan audiens, beri konteks minimum, dan tetapkan satu hal utama yang ingin diketahui penonton. Gunakan contoh sehari-hari hanya jika membantu; contoh rekaan wajib jelas sebagai ilustrasi hipotetis dan tidak boleh disajikan sebagai fakta.\n- Fase 3: jelaskan kronologi, data, atau latar belakang secara runtut. Tampilkan respons/langkah pihak terkait bila tersedia. Setiap perkembangan harus menambah informasi atau menaikkan taruhan; jangan mengulang.\n- Fase 4: tunjukkan titik balik dan gap antara ekspektasi dengan kenyataan. Untuk berita ringan/prestasi/penemuan, jangan memaksakan tragedi atau bencana: gunakan keterbatasan, risiko, hambatan, atau pertanyaan yang belum terjawab dan benar-benar relevan. Jangan menciptakan All Is Lost palsu.\n- Fase 5: bayar Open Loop yang ditanam di awal, jawab pertanyaan utama secara langsung, lalu tambahkan satu wawasan/konsekuensi/perubahan pemahaman yang belum disampaikan sebelumnya. Penutup harus membawa cerita maju, bukan merangkum ulang hook, mengulang pertanyaan pembuka, atau mengulang alasan topik ini menarik. Jangan mengemis like/follow.\n- Setiap paragraf dan kalimat harus membawa fakta, konteks, sebab-akibat, konsekuensi, atau perubahan emosi yang baru. Jika kalimat hanya menyatakan ulang informasi sebelumnya dengan sinonim, hapus atau ganti dengan perkembangan baru yang didukung konteks.\n- Jangan mengulang pertanyaan retoris, premis, fakta utama, atau kesimpulan dalam beberapa fase. Satu fakta boleh dirujuk kembali hanya jika ada informasi/konsekuensi baru yang ditambahkan.\n- Open Loop wajib dibayar. Jangan menanam misteri palsu, menahan fakta penting secara manipulatif, atau menjanjikan jawaban yang tidak tersedia di sumber.\n- Lima fase harus tersambung secara sebab-akibat dan terasa sebagai satu cerita. Lima fase internal tidak boleh muncul sebagai lima paragraf/kolom terpisah yang diberi label.\n\nAKURASI DAN INTEGRITAS FAKTA:\n- Gunakan hanya fakta yang benar-benar tersedia dalam konteks input. URL sumber adalah referensi, bukan bukti bahwa isi halaman sudah dibaca. Jangan mengaku telah memeriksa artikel jika teks artikelnya tidak diberikan.\n- Jangan mengarang angka, kutipan, tanggal, kronologi, identitas, motif, respons publik, dampak, atau perkembangan terbaru. Bedakan fakta, klaim narasumber, analisis, dan ilustrasi hipotetis.\n- Jika informasi tidak cukup untuk mendukung klaim atau payoff tertentu, jangan menebak. Masukkan kebutuhan verifikasi ke warnings dan gunakan narasi yang berhati-hati.\n- Jangan menambahkan dialog fiktif atau membuat orang nyata mengucapkan sesuatu yang tidak ada di sumber.\n\nPANJANG DAN TEMPO:\n- Target total " + wordRange.min + "–" + wordRange.max + " kata. Alokasi kata per fase adalah panduan proporsional yang tercantum di atas. Jaga durasi pada " + totalSeconds + " detik.\n- Durasi pendek berarti memadatkan kalimat dan memilih satu konflik utama, bukan menghapus fase. Durasi panjang berarti menambah konteks, bukti, perkembangan, dan komplikasi yang relevan, bukan filler.\n- Jangan memaksakan jumlah kata dengan pengulangan. Jika sumber tidak cukup, prioritaskan akurasi dan tambahkan warning.\n\nRUANG LINGKUP:\n- Tugas ini hanya menulis naskah. Jangan membuat produksi VO, memilih suara, storyboard, shot list, arahan visual, gambar/video, musik, SFX, subtitle, editing, atau rendering.\n\nQUALITY CONTROL INTERNAL SEBELUM OUTPUT:\nPeriksa dan perbaiki secara internal: kekuatan hook; relevansi dampak audiens; kejelasan tujuan/pertanyaan utama; eskalasi sebab-akibat; perubahan emosi/pemahaman; titik balik yang faktual; Open Loop yang benar-benar terbayar; payoff yang tidak mengulang; bahasa alami saat dibacakan; akurasi fakta; dan kesesuaian durasi. Jangan tampilkan checklist atau skor QC kepada penonton.\n\nKELUARAN JSON VALID SAJA dengan bentuk: {\"title\":\"...\",\"premise\":\"...\",\"audiencePromise\":\"...\",\"totalSeconds\":" + totalSeconds + ",\"sections\":[{\"id\":\"phase-1\",\"duration\":15,\"script\":\"teks narasi fase ini\",\"narrative\":\"fungsi internal\",\"transition\":\"jembatan internal\",\"subBeats\":[{\"label\":\"...\"}]}],\"warnings\":[\"...\"]}. sections wajib tepat lima objek berurutan phase-1 sampai phase-5. Total duration kelima fase harus tepat " + totalSeconds + " detik. Field narrative dan transition hanya metadata internal, bukan bagian dari naskah yang dibaca penonton.";  } else if (mode === "revise-script") {
    userPrompt = "Revisi naskah cerita LENGKAP berikut berdasarkan instruksi pengguna. Kembalikan satu cerita utuh yang mengalir dari awal sampai akhir, bukan lima bagian berjudul, bukan outline, dan jangan menampilkan nama metode atau teknik penulisan. Pertahankan kesinambungan sebab-akibat, tokoh/contoh utama, tujuan, konflik, perkembangan emosi, rasa penasaran, serta payoff. Hilangkan pengulangan fakta/gagasan antar fase; penutup wajib menjawab hook dan memberi wawasan baru, bukan mengulang pembukaan. Setiap kalimat harus menambah informasi atau perkembangan. Kembalikan juga lima bagian internal berurutan, dengan naskah tiap fase dipisah agar dapat diteruskan ke proses berikutnya. Format JSON wajib memuat script dan sections array berisi tepat lima objek berurutan dengan id phase-1 sampai phase-5; setiap objek memiliki script, duration, narrative, transition, dan subBeats.\n\nIDE: " + JSON.stringify(ideaContext) +
      "\nDURASI TARGET: " + totalSeconds + " detik.\nNASKAH SAAT INI:\n" + clean(body.currentScript, 24000) +
      "\nINSTRUKSI PENGGUNA: " + revisionInstruction +
      "\n\nKERANGKA YANG TETAP WAJIB: " + phaseContract + "\nTarget panjang revisi " + wordRange.min + "–" + wordRange.max + " kata. Pertahankan Open Loop yang dibayar, eskalasi sebab-akibat, akurasi sumber, dan lima fungsi fase. Jangan memaksakan tragedi pada topik yang tidak memilikinya." +
      "\n\nRuang lingkup hanya penulisan naskah. Jangan menulis arahan produksi VO, storyboard, shot list, visual, musik, sound effect, subtitle, editing, atau rendering. Keluarkan JSON valid saja berbentuk {\"script\":\"naskah lengkap hasil revisi\",\"sections\":[{\"id\":\"phase-1\",\"duration\":20,\"script\":\"teks fase\",\"narrative\":\"catatan internal\",\"transition\":\"jembatan internal\",\"subBeats\":[{\"label\":\"beat\"}]}]}. Sections harus tepat lima objek sesuai urutan phase-1 sampai phase-5.";
  } else {
    const index = PHASES.findIndex((phase) => phase.id === body.targetPhaseId);
    const currentSection = body.currentDraft.sections[index];
    const surrounding = body.currentDraft.sections.map((section: any, i: number) => ({ phase: PHASES[i].title, script: i === index ? "[BAGIAN YANG DIREVISI]" : clean(section.script, 4000) }));
    userPrompt = "Revisi hanya satu fase naskah berikut sesuai instruksi pengguna. Jangan mengubah atau menulis ulang fase lain.\n\nIDE: " + JSON.stringify(ideaContext) +
      "\nFASE TARGET: " + PHASES[index].title + "\nPASANGAN WAJIB: Blake Snyder " + PHASES[index].snyder + "; Robert McKee " + PHASES[index].mckee +
      "\nFUNGSI: " + PHASES[index].fn + "\nDURASI FASE: " + currentSection.duration + " detik." +
      "\nNASKAH FASE SAAT INI: " + clean(currentSection.script, 12000) +
      "\nKONTEKS FASE LAIN (hanya untuk kesinambungan, jangan diubah): " + JSON.stringify(surrounding) +
      "\nINSTRUKSI PENGGUNA: " + revisionInstruction +
      "\n\nPertahankan Open Loop dan kesinambungan cerita. Jangan menambahkan fakta yang tidak ada di konteks. Jika merevisi fase 1, tanam pertanyaan utama yang spesifik; jika merevisi fase 5, bayar pertanyaan utama tersebut. Untuk fase 4, jangan membuat tragedi palsu." +
      "\n\nPertahankan fase tetap sesuai fungsi dan pasangan tekniknya. Jangan menambah VO produksi, visual direction, storyboard, sound, subtitle, editing atau rendering. Keluarkan JSON valid saja berbentuk {\"section\":{\"script\":\"...\",\"narrative\":\"...\",\"transition\":\"...\",\"subBeats\":[{\"label\":\"...\"}]}}.";
  }
  try {
    const maxTokens = mode === "generate" ? Math.min(MAX_OUTPUT_TOKENS, Math.max(1800, Math.ceil(totalSeconds * 5.5))) : mode === "revise-script" ? 3200 : 1600;
    let result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: "Anda adalah penulis naskah berita dan explainer TikTok profesional untuk audiens Indonesia. Tulis bahasa lisan yang natural, singkat, jelas, dinamis, dan faktual. Patuhi lima fungsi fase internal secara berurutan, gunakan Open Loop yang dibayar, konflik sebab-akibat, perubahan pemahaman, dan payoff. Jangan tampilkan label fase atau nama teknik. Jangan menciptakan fakta, angka, kutipan, dialog, kronologi, atau dampak yang tidak ada di input. URL bukan bukti bahwa isi halaman telah dibaca. Untuk topik yang tidak memiliki tragedi, jangan menciptakan titik terendah palsu. Jangan mengulang kalimat untuk mengejar jumlah kata." },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: maxTokens,
      temperature: 0.68,
      top_p: 0.9,
    });
    let parsed = extractModelJson(result);
    if (mode === "generate" && (getSections(parsed).length !== 5 || getSections(parsed).some((section) => !section || clean(section.script, 12000).length < 35) || countWords(getSections(parsed).map((section) => clean(section?.script, 12000)).join(" ")) < wordRange.min * 0.8 || countWords(getSections(parsed).map((section) => clean(section?.script, 12000)).join(" ")) > wordRange.max * 1.25)) {
      const retryPrompt = userPrompt + "\n\nPERBAIKAN WAJIB: respons sebelumnya belum memenuhi struktur lima fase atau target panjang. Tulis ulang dari awal dengan tepat lima objek dalam array sections, id phase-1 sampai phase-5. Target total " + wordRange.min + "–" + wordRange.max + " kata. Kembangkan hanya dengan konteks dan fakta yang tersedia; jangan mengarang atau mengulang. Isi script tiap fase dengan narasi konkret, bukan outline. Keluarkan JSON saja.";
      result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: "Perbaiki format dan kelengkapan naskah. Hasilkan tepat lima fase dalam array sections. Bahasa Indonesia jelas dan konkret. Jangan keluarkan teks di luar JSON." },
          { role: "user", content: retryPrompt },
        ],
        response_format: { type: "json_object" },
        max_tokens: maxTokens,
        temperature: 0.45,
        top_p: 0.85,
      });
      parsed = extractModelJson(result);
    }
    let qualityWarnings: string[] = [];
    if (mode === "generate" || mode === "revise-script") {
      let candidateSections = getSections(parsed);
      if (candidateSections.length === 5 && candidateSections.every((section) => section && typeof section.script === "string" && section.script.trim().length > 0)) {
        const issues = narrativeQualityIssues(candidateSections);
        if (issues.length > 0) {
          const repairPrompt = "Revisi kualitas naskah berikut. Pertahankan lima fase, durasi target " + totalSeconds + " detik, dan semua fakta yang tersedia. Jangan menambah fakta baru. Perbaiki pengulangan gagasan/kalimat antar fase, terutama penutup yang mengulang hook. Fase 5 harus menjawab pertanyaan pembuka dan memberi wawasan/perubahan pemahaman baru. Setiap kalimat harus menambah informasi, sebab-akibat, konsekuensi, atau perkembangan; jangan sekadar mengganti kata dengan sinonim. Target panjang " + wordRange.min + "–" + wordRange.max + " kata. Masalah: " + issues.join(" ") + "\nIDE/KONTEKS: " + JSON.stringify(ideaContext) + "\nNASKAH: " + JSON.stringify(candidateSections) + "\nKembalikan JSON valid dengan sections tepat lima objek berurutan phase-1 sampai phase-5; pertahankan field script, duration, narrative, transition, subBeats.";
          const repaired = await env.AI.run(MODEL, {
            messages: [
              { role: "system", content: "Anda editor naskah senior. Hilangkan repetisi dan perkuat payoff tanpa mengarang fakta. Keluarkan JSON valid saja." },
              { role: "user", content: repairPrompt },
            ],
            response_format: { type: "json_object" },
            max_tokens: maxTokens,
            temperature: 0.35,
            top_p: 0.8,
          });
          const repairedParsed = extractModelJson(repaired);
          const repairedSections = getSections(repairedParsed);
          if (repairedSections.length === 5 && repairedSections.every((section) => section && typeof section.script === "string" && section.script.trim().length > 0)) {
            candidateSections = repairedSections.map((section: any, index: number) => ({
              ...candidateSections[index],
              ...section,
              narrative: clean(section.narrative, 1600) || clean(candidateSections[index]?.narrative, 1600),
              transition: clean(section.transition, 1000) || clean(candidateSections[index]?.transition, 1000),
              subBeats: Array.isArray(section.subBeats) && section.subBeats.length ? section.subBeats : candidateSections[index]?.subBeats,
            }));
            parsed = { ...parsed, sections: candidateSections };
          }
          qualityWarnings = narrativeQualityIssues(candidateSections);
          if (qualityWarnings.length) qualityWarnings = ["Pemeriksaan otomatis masih mendeteksi kemungkinan pengulangan; tinjau naskah sebelum disetujui.", ...qualityWarnings].slice(0, 5);
        }
      }
    }
    if (mode === "generate") {
      if (!Array.isArray(parsed.sections) || parsed.sections.length !== 5) throw new Error("Model tidak menghasilkan tepat lima fase.");
      const sections = normalizeSections(parsed.sections, totalSeconds);
      if (sections.some((section) => section.script.length < 35 || section.narrative.length < 10 || section.transition.length < 8)) throw new Error("Naskah AI belum lengkap pada satu atau lebih fase.");
      return json({
        draft: {
          title: clean(parsed.title, 240) || ideaTitle,
          premise: clean(parsed.premise, 1200),
          audiencePromise: clean(parsed.audiencePromise, 800),
          sections, totalSeconds,
          wordCount: countWords(sections.map((section) => section.script).join(" ")),
          wordTarget: { min: wordRange.min, max: wordRange.max, target: wordRange.target },
          warnings: [...(Array.isArray(parsed.warnings) ? parsed.warnings.map((item: unknown) => clean(item, 500)).filter(Boolean).slice(0, 7) : []), ...(countWords(sections.map((section) => section.script).join(" ")) < wordRange.min * 0.9 ? ["Naskah lebih pendek dari target durasi; pertimbangkan memperluas konteks hanya jika sumber mendukung."] : countWords(sections.map((section) => section.script).join(" ")) > wordRange.max * 1.25 ? ["Naskah lebih panjang dari target durasi; pertimbangkan pemadatan tanpa menghapus lima fungsi cerita."] : []), ...qualityWarnings].slice(0, 8),
        },
        model: MODEL,
      });
    }
    if (mode === "revise-script") {
      const rawSections = getSections(parsed);
      if (rawSections.length !== 5 || rawSections.some((section) => !section || typeof section !== "object")) throw new Error("Revisi AI belum mengembalikan lima bagian internal. Coba ulangi revisi.");
      const sections = normalizeSections(rawSections, totalSeconds);
      if (sections.some((section) => section.script.length < 35)) throw new Error("Salah satu bagian hasil revisi terlalu pendek.");
      const script = sections.map((section) => section.script).join("\n\n");
      return json({ script, sections, totalSeconds, warnings: qualityWarnings, model: MODEL });
    }
    const index = PHASES.findIndex((phase) => phase.id === body.targetPhaseId);
    const revised = parsed.section || parsed;
    const current = body.currentDraft.sections[index];
    const rawSubBeats = Array.isArray(revised.subBeats) ? revised.subBeats.slice(0, 6) : current.subBeats;
    const count = Math.max(1, Math.min(current.duration, rawSubBeats.length));
    let elapsed = 0;
    const subBeats = Array.from({ length: count }, (_, i) => {
      const duration = i === count - 1 ? current.duration - elapsed : Math.max(1, Math.floor(current.duration / count));
      elapsed += duration;
      return { id: current.id + "-sub-" + (i + 1), label: clean(rawSubBeats[i]?.label, 100) || ("Pengembangan " + (i + 1)), duration };
    });
    const section = { ...current, script: clean(revised.script, 12000), narrative: clean(revised.narrative, 1600), transition: clean(revised.transition, 1000), subBeats };
    if (section.script.length < 35 || section.narrative.length < 10 || section.transition.length < 8) throw new Error("Hasil revisi AI belum lengkap.");
    return json({ section, model: MODEL });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "AI gagal menyusun naskah. Coba ulangi." }, 502);
  }
};
