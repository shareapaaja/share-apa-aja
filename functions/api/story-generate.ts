interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const MAX_OUTPUT_TOKENS = 4096;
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
    category: clean(idea.category, 100), hashtag: clean(idea.hashtag, 120),
    trendScore: Number.isFinite(Number(idea.score)) ? Number(idea.score) : null,
    source: clean(idea.source, 300), sourceUrl: clean(idea.sourceUrl, 800),
    evidenceUrl: clean(idea.evidenceUrl, 800), contextSource: clean(idea.contextSource, 300),
    contextUrl: clean(idea.contextUrl, 800),
  };
  const totalSeconds = Math.round(Number(body.durationSeconds) || 120);
  if (mode === "generate" && (totalSeconds < 15 || totalSeconds > 900)) return json({ error: "Durasi harus antara 15 dan 900 detik." }, 400);
  if (mode !== "generate" && !validCurrentDraft(body.currentDraft)) return json({ error: "Data naskah revisi tidak lengkap atau urutan fase tidak valid." }, 400);
  if (mode === "revise-phase" && !PHASES.some((phase) => phase.id === body.targetPhaseId)) return json({ error: "Fase revisi tidak valid." }, 400);
  if (mode === "revise-script" && clean(body.currentScript, 24000).length < 35) return json({ error: "Naskah lengkap belum tersedia." }, 400);
  const revisionInstruction = clean(body.revisionInstruction, 1200);
  if (mode !== "generate" && revisionInstruction.length < 5) return json({ error: "Instruksi revisi terlalu singkat." }, 400);
  const phaseContract = PHASES.map((phase, index) => (index + 1) + ". " + phase.title + "\n- Blake Snyder: " + phase.snyder + "\n- Robert McKee: " + phase.mckee + "\n- Fungsi wajib: " + phase.fn).join("\n");
  let userPrompt: string;
  if (mode === "generate") {
    userPrompt = "Buat naskah cerita lengkap berbahasa Indonesia berdasarkan ide terpilih berikut. Target durasi tepat " + totalSeconds + " detik.\n\nIDE:\n" + JSON.stringify(ideaContext) +
      "\n\nKERANGKA WAJIB (tidak boleh diubah urutan, dihilangkan, atau diganti):\n" + phaseContract +
      "\n\nATURAN PENULISAN:\n- Hasilkan tepat lima fase utama sesuai urutan di atas. Tiap fase harus menjalankan kedua teknik dan fungsi naratifnya." +
      "\n- Pembagian durasi adaptif sesuai kompleksitas; boleh membuat 1-6 subfase di dalam setiap fase. Jumlah subfase dan durasi internal fleksibel, tetapi total durasi harus " + totalSeconds + " detik." +
      "\n- Setiap fase wajib berisi naskah yang benar-benar ditulis, bukan outline kosong. Buat cerita utuh, saling sebab-akibat, enak didengar saat dibacakan, dengan dialog/narasi yang alami bila relevan.\n- Target panjang sekitar " + Math.min(1600, Math.max(45, Math.round(totalSeconds * 2.2))) + " kata total untuk durasi ini; jangan terlalu singkat atau bertele-tele.\n- Gunakan bahasa Indonesia sehari-hari yang jelas. Hindari abstraksi, jargon, kalimat motivasi generik, dan frasa kabur tanpa contoh konkret.\n- Untuk topik berita/explainer, gunakan satu contoh kehidupan sehari-hari yang spesifik sebagai benang merah. Tandai contoh rekaan sebagai ilustrasi hipotetis." +
      "\n- Fase 1 membuka dengan gambaran/kalimat yang kuat dan pemicu masalah. Fase 2 membangun simpati dan tujuan. Fase 3 memberi perkembangan dan komplikasi yang meningkat. Fase 4 menghadirkan titik terendah serta gap ekspektasi-realitas. Fase 5 mengontraskan pembukaan dan memberi value shift/payoff yang memuaskan." +
      "\n- Tulis sebagai satu naskah utuh yang mengalir, bukan lima esai terpisah. Antarbagian harus tersambung secara sebab-akibat; jangan tampilkan judul fase, label teknik, atau uraian metode di teks naskah." +
      "\n- Bangun Open Loop secara alami: tanam pertanyaan kuat sejak pembukaan, pertahankan rasa penasaran dengan petunjuk atau pertanyaan lanjutan, dan bayar pertanyaan utama pada penutup. Jangan membuat misteri palsu." +
      "\n- Tokoh/figur atau sudut pandang utama, tujuan, taruhan, tindakan, dan konsekuensi harus konkret. Untuk explainer, gunakan satu orang atau situasi sehari-hari sebagai benang merah. Jangan mengklaim contoh hipotetis sebagai kejadian nyata. Setiap komplikasi berkembang dari pilihan atau kejadian sebelumnya; titik terendah harus terasa earned; payoff harus menjawab konflik utama." +
      "\n- Akhir setiap fase harus mengalir ke fase berikutnya; akhir cerita harus menjawab atau membayar janji pembukaan." +
      "\n- Jangan mengarang fakta, angka, kutipan, sumber, atau peristiwa. Jika ide membutuhkan fakta yang belum disediakan, gunakan bahasa hati-hati dan cantumkan peringatan pada warnings." +
      "\n- Ruang lingkup hanya penulisan naskah. Jangan menulis arahan VO produksi, pilihan suara, storyboard, shot list, visual production direction, musik, sound effect, subtitle, editing, atau rendering." +
      "\n- Keluarkan JSON valid saja dengan bentuk: {\"title\":\"...\",\"premise\":\"...\",\"audiencePromise\":\"...\",\"totalSeconds\":" + totalSeconds + ",\"sections\":[{\"id\":\"phase-1\",\"duration\":12,\"script\":\"naskah lengkap fase ini\",\"narrative\":\"fungsi dan perkembangan cerita\",\"transition\":\"jembatan ke fase berikutnya\",\"subBeats\":[{\"label\":\"...\"}]}],\"warnings\":[\"...\"]}. Isi sections dengan tepat lima objek phase-1 sampai phase-5. Durasi kelima fase harus berjumlah " + totalSeconds + ".";
  } else if (mode === "revise-script") {
    userPrompt = "Revisi naskah cerita LENGKAP berikut berdasarkan instruksi pengguna. Kembalikan satu cerita utuh yang mengalir dari awal sampai akhir, bukan lima bagian berjudul, bukan outline, dan jangan menampilkan nama metode atau teknik penulisan. Pertahankan kesinambungan sebab-akibat, tokoh/contoh utama, tujuan, konflik, perkembangan emosi, rasa penasaran, serta payoff. Kembalikan juga lima bagian internal berurutan, dengan naskah tiap fase dipisah agar dapat diteruskan ke proses berikutnya. Format JSON wajib memuat script dan sections array berisi tepat lima objek berurutan dengan id phase-1 sampai phase-5; setiap objek memiliki script, duration, narrative, transition, dan subBeats.\n\nIDE: " + JSON.stringify(ideaContext) +
      "\nDURASI TARGET: " + totalSeconds + " detik.\nNASKAH SAAT INI:\n" + clean(body.currentScript, 24000) +
      "\nINSTRUKSI PENGGUNA: " + revisionInstruction +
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
      "\n\nPertahankan fase tetap sesuai fungsi dan pasangan tekniknya. Jangan menambah VO produksi, visual direction, storyboard, sound, subtitle, editing atau rendering. Keluarkan JSON valid saja berbentuk {\"section\":{\"script\":\"...\",\"narrative\":\"...\",\"transition\":\"...\",\"subBeats\":[{\"label\":\"...\"}]}}.";
  }
  try {
    const maxTokens = mode === "generate" ? Math.min(MAX_OUTPUT_TOKENS, Math.max(2200, Math.ceil(totalSeconds * 4.5))) : mode === "revise-script" ? 2600 : 1400;
    let result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: "Anda adalah penulis naskah profesional. Hasil harus jelas, konkret, natural, mudah dipahami penonton Indonesia, dan terasa sebagai satu cerita utuh. Patuhi kontrak naratif internal tanpa menyebut metode atau label fase dalam teks naskah. Hindari kalimat abstrak, pengulangan, jargon, dan pesan moral generik. Jangan membuat fakta." },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: maxTokens,
      temperature: 0.68,
      top_p: 0.9,
    });
    let parsed = extractModelJson(result);
    if (mode === "generate" && (getSections(parsed).length !== 5 || getSections(parsed).some((section) => !section || clean(section.script, 12000).length < 35))) {
      const retryPrompt = userPrompt + "\n\nPERBAIKAN WAJIB: respons sebelumnya tidak menghasilkan lima objek fase. Tulis ulang dari awal dan keluarkan tepat lima objek dalam array sections. Gunakan id phase-1 sampai phase-5 sesuai urutan. Jangan menggabungkan atau menghilangkan fase. Isi script tiap fase dengan naskah konkret, bukan outline. Keluarkan JSON saja.";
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
          warnings: Array.isArray(parsed.warnings) ? parsed.warnings.map((item: unknown) => clean(item, 500)).filter(Boolean).slice(0, 8) : [],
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
      return json({ script, sections, totalSeconds, model: MODEL });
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
