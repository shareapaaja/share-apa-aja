interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const MAX_OUTPUT_TOKENS = 5000;
const PHASES = [
  { id: "phase-1", title: "Hook & Open Loop", snyder: "Opening Image", mckee: "Inciting Incident", fn: "Buka dengan mitos, pertanyaan, fakta mengejutkan, atau masalah yang relevan; tanam satu pertanyaan belajar yang spesifik untuk dijawab di akhir." },
  { id: "phase-2", title: "Stakes: Kenapa Ini Penting?", snyder: "Save the Cat", mckee: "Object of Desire", fn: "Bangun keterhubungan dengan pengalaman audiens dan jelaskan konsekuensi jika konsep ini tidak dipahami; tetapkan tujuan belajar yang jelas." },
  { id: "phase-3", title: "Core Concept & Aha Moment", snyder: "Fun & Games", mckee: "Progressive Complications", fn: "Uraikan konsep secara bertahap dengan analogi sehari-hari yang akurat; setiap beat menambah pemahaman hingga muncul Aha Moment." },
  { id: "phase-4", title: "The Twist: Hambatan atau Asumsi", snyder: "All Is Lost", mckee: "The Gap", fn: "Tunjukkan miskonsepsi, asumsi pembatas, atau tantangan nyata yang relevan; jangan memaksakan tragedi atau konflik palsu." },
  { id: "phase-5", title: "Payoff & Actionable Step", snyder: "Final Image", mckee: "Value Shift", fn: "Jawab Open Loop secara tuntas, tunjukkan perubahan pemahaman, lalu berikan satu langkah praktis yang relevan dan aman dilakukan audiens." },
] as const;
const NARRATIVE_MODES = {
 detective_mystery:{label:"Detective / Mystery",description:"Bangun misteri dari petunjuk sumber secara bertahap dan ungkap inti edukasi pada 25% akhir video; jangan pernah menahan informasi keselamatan atau fakta penting yang perlu diketahui lebih awal."},
 object_pov:{label:"Object POV",description:"Gunakan sudut pandang orang pertama dari objek, makhluk, atau subjek relevan; tandai dramatisasi bila bukan kesaksian nyata."},
 contrarian:{label:"Contrarian",description:"Tantang anggapan yang benar-benar umum dalam lima detik pertama dengan data atau sumber yang dapat diperiksa. Jangan mengarang opini mayoritas atau memelintir data."},
 raw_slice_of_life:{label:"Raw Slice-of-Life",description:"Gunakan observasi sehari-hari yang lugas, jujur, ringan, dan boleh satir. Hindari bahasa puitis, metafora berlebihan, serta dramatisasi; arahan musik/produksi tetap di luar tugas Penulis Narasi."},
} as const;
const NARRATIVE_PERSONAS = {
 detective_mystery: [
  "GAYA NARASI: DETECTIVE / MYSTERY",
  '- Perlakukan inti edukasi sebagai "rahasia atau teka-teki" yang baru boleh terpecahkan di 25% akhir video.',
  '- Gunakan kata transisi investigasi secara alami: "Anehnya...", "Tapi begitu diteliti lebih dalam...", "Jawabannya ternyata tersembunyi di...".',
  "- Jaga tensi tetap penasaran dan hindari nada menggurui.",
  "- Bangun petunjuk secara jujur; jangan menciptakan misteri atau menahan informasi keselamatan dan fakta penting yang perlu diketahui lebih awal.",
 ].join("\n"),
 contrarian: [
  "GAYA NARASI: CONTRARIAN (PEMBANTAH MITOS)",
  "- Buka dengan kontras konkret dalam 1–2 kalimat pertama; jangan mulai dengan pertanyaan akademis atau definisi.",
  "- Bangun argumen dari klaim pembanding yang benar-benar tercatat di sumber/konteks, fakta yang mengoreksinya, lalu bukti atau alasan yang menjelaskan perbedaannya.",
  "- Jika sumber tidak membuktikan kepercayaan umum, jangan menulis 'banyak orang percaya' atau menciptakan mitos. Gunakan kontras yang tersedia: ekspektasi vs kejadian, tujuan vs cara, atau dua fakta dari sumber.",
  "- Nada tegas, cerdas, sedikit provokatif; gunakan kalimat lisan pendek. Jangan mengubah korelasi menjadi sebab-akibat.",
  "- Jika bahan tidak mendukung pembantahan kuat, nyatakan batas informasi dengan jujur alih-alih mengarang lawan argumen.",
 ].join("\n"),
 object_pov: [
  "GAYA NARASI: OBJECT POV (SUDUT PANDANG OBJEK)",
  '- WAJIB gunakan kata ganti orang pertama ("gue" atau "aku") sebagai objek/subjek utama dalam topik.',
  "- Jelaskan mekanisme edukasi melalui apa yang dirasakan dan dilakukan oleh objek tersebut; tandai sebagai dramatisasi jika objek bukan narator nyata.",
  "- WAJIB sesuaikan kalimat hook Fase 1 agar menyatu mulus dengan sudut pandang orang pertama tanpa mengubah makna inti atau fakta.",
 ].join("\n"),
 raw_slice_of_life: [
  "GAYA NARASI: RAW SLICE-OF-LIFE",
  "- Tulis seperti teman tongkrongan yang ngobrol jujur dan sedikit satir soal kebiasaan sehari-hari.",
  "- Hindari kata-kata puitis, dramatis, atau kalimat motivasi klise.",
  "- Biarkan fakta edukasi di akhir cerita menjadi tamparan halus yang membuat penonton berpikir sendiri.",
 ].join("\n"),
} as const;
const NARRATIVE_STRATEGIES = {
 in_media_res:{label:"In Media Res",instruction:"Mulai langsung di tengah momen, kejadian, atau konsekuensi konkret. Hindari pembuka generik 'Tahukah kamu' atau 'Pernahkah kamu'."},
 trojan_horse:{label:"Trojan Horse",instruction:"Buka dengan hiburan, teka-teki, atau situasi pemancing rasa ingin tahu; makna edukasi/motivasi terungkap alami dengan payoff nyata, bukan clickbait."},
 pov_narrative:{label:"POV Narrative",instruction:"Ceritakan dari sudut pandang orang pertama subjek relevan. Jika fiktif, beri konteks dramatisasi dan jangan mengarang pengalaman faktual."},
 contradiction_loop:{label:"Contradiction Loop",instruction:"Bangun satu loop utuh: (1) perkenalkan dua hal/fakta A dan B yang tampak bertolak belakang atau tidak berkaitan; (2) tanam pertanyaan spesifik tentang hubungan keduanya; (3) uraikan petunjuk dan mekanisme yang didukung sumber; (4) tutup dengan payoff yang menjawab pertanyaan dan mengubah cara pandang. Hubungan A–B wajib bersumber; jangan memilih pasangan acak, menciptakan kontradiksi palsu, atau menyamakan kebetulan dengan sebab-akibat. Jika sumber hanya mendukung satu gagasan, jangan memaksakan loop—gunakan kontras internal yang tersedia dan beri catatan keterbatasan."},
} as const;
const MODE_STRATEGIES: Record<keyof typeof NARRATIVE_MODES, Array<keyof typeof NARRATIVE_STRATEGIES>> = {
 detective_mystery:["in_media_res","trojan_horse"],object_pov:["pov_narrative"],contrarian:["contradiction_loop"],raw_slice_of_life:["trojan_horse","in_media_res"],
};
function chooseNarrativeMode(category:string,previous:string):keyof typeof NARRATIVE_MODES{
 const value=category.toLocaleLowerCase("id-ID");
 let pool:Array<keyof typeof NARRATIVE_MODES>=["detective_mystery","object_pov","contrarian","raw_slice_of_life"];
 if(/alam|kesehatan|kebugaran|konten buatan ai|perjalanan/.test(value))pool=["detective_mystery"];
 else if(/hewan|makanan|minuman|seni kreatif|tarian/.test(value))pool=["object_pov"];
 else if(/fesyen|kecantikan|olahraga/.test(value))pool=["contrarian"];
 else if(/humor/.test(value))pool=["raw_slice_of_life"];
 else if(/gaya hidup/.test(value))pool=["contrarian","raw_slice_of_life"];
 const alternatives=pool.filter(item=>item!==previous),choices=alternatives.length?alternatives:pool;
 return choices[Math.floor(Math.random()*choices.length)];
}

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
function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function getWordRange(seconds: number): { min: number; max: number; target: number } {
  const presets: Record<number, [number, number]> = {
    30: [65, 80], 45: [95, 115], 60: [125, 155], 90: [190, 230],
    120: [260, 310], 150: [325, 385], 180: [390, 465],
    240: [520, 620], 300: [650, 775],
  };
  const range = seconds >= 90 && seconds <= 120
    ? [Math.round(220 + ((seconds - 90) * 40) / 30), Math.round(240 + ((seconds - 90) * 40) / 30)]
    : presets[seconds] || [Math.floor(seconds * 130 / 60), Math.ceil(seconds * 155 / 60)];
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
function narrativeQualityIssues(sections: any[], modeId?: string, strategyId?: string): string[] {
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
  const fullText = sections.map((section) => clean(section?.script, 12000)).join(" ");
  const openingText = clean(sections[0]?.script, 12000).slice(0, 520);
  if (/\b(dengan demikian|oleh karena itu|dapat disimpulkan|signifikan|dipresentasikan|miskonsepsi)\b/i.test(fullText)) issues.push("Ada diksi formal/akademis yang berpotensi kaku untuk VO; ubah menjadi bahasa percakapan yang natural tanpa mengubah makna.");
  if (/\b(mari kita mulai dengan mengunjungi|jangan lupa like|follow untuk|sampai jumpa)\b/i.test(sections[4]?.script || "")) issues.push("Penutup memakai CTA generik yang belum tentu realistis; ganti dengan refleksi, pertanyaan, atau tindakan yang relevan.");
  const repeated = sentences.filter((item, index) => sentences.slice(0, index).some((prior) => tokenSimilarity(prior.text, item.text) >= 0.58));
  if (repeated.length >= 2) issues.push("Ada beberapa kalimat yang mengulang gagasan meski susunan katanya berbeda; setiap paragraf harus membawa informasi atau perkembangan baru.");
  if (modeId === "contrarian") {
    if (/^\s*(mengapa|bagaimana|apa itu|kenapa)\b/i.test(openingText)) issues.push("Hook Contrarian masih berupa pertanyaan akademis; mulai dengan kontras konkret yang didukung bahan.");
    if (/\b(beberapa orang mungkin berpikir|banyak orang percaya|orang-orang mengira)\b/i.test(openingText)) issues.push("Pembukaan menyebut kepercayaan publik tanpa bukti eksplisit; ganti dengan kontras faktual dari sumber.");
  }
  if (strategyId === "contradiction_loop") {
    if (!/\b(ternyata|justru|padahal|hubungannya|kuncinya|di sinilah|yang menghubungkan)\b/i.test(fullText)) issues.push("Contradiction Loop belum menunjukkan momen pengungkapan hubungan antara dua gagasan.");
    if (tokenSimilarity(openingText, ending) >= 0.4) issues.push("Payoff Contradiction Loop belum cukup berkembang dari premis pembuka.");
  }
  return [...new Set(issues)];
}
function validCurrentDraft(value: any): boolean {
  return !!value && Array.isArray(value.sections) && value.sections.length === 5 &&
    value.sections.every((section: any, index: number) => section?.id === PHASES[index].id && typeof section.script === "string" && section.script.length > 0);
}
function extractModelJson(result: any): any {
  const response = result?.response;
  if (typeof response === "string") { const text = response.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim(); try { return JSON.parse(text); } catch { const first = text.indexOf("{"), last = text.lastIndexOf("}"); if (first >= 0 && last > first) return JSON.parse(text.slice(first, last + 1)); throw new Error("Model tidak mengembalikan JSON yang valid."); } }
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
    const fallbackTransitions = [
      "Buka pertanyaan yang membuat audiens ingin memahami topik ini.",
      "Hubungkan rasa ingin tahu dengan alasan topik ini penting bagi kehidupan audiens.",
      "Bangun penjelasan inti secara bertahap hingga konsepnya terasa masuk akal.",
      "Uji pemahaman dengan membongkar miskonsepsi atau batasan yang relevan.",
      "Tutup lingkaran pertanyaan dengan pemahaman baru dan satu langkah praktis.",
    ];
    return { id: phase.id, title: phase.title, duration, script: clean(raw.script, 12000), narrative: clean(raw.narrative, 1600) || phase.fn, transition: clean(raw.transition, 1000) || fallbackTransitions[index], subBeats };
  });
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview. Periksa binding AI." }, 503);
  let body: any;
  try {
    const raw = await readLimitedText(request, 30000);
    body = JSON.parse(raw);
  } catch (error) {
    if (error instanceof Error && error.message.includes("melewati batas ukuran")) return json({ error: "Permintaan terlalu besar." }, 413);
    return json({ error: "Format permintaan tidak valid." }, 400);
  }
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
    selectedHook: idea.selectedHook && typeof idea.selectedHook === "object" ? { type: clean(idea.selectedHook.type, 100), text: clean(idea.selectedHook.text, 700) } : null,
    creativeBrief: idea.creativeBrief && typeof idea.creativeBrief === "object" ? JSON.stringify(idea.creativeBrief).slice(0, 9000) : "",
  };
  const totalSeconds = Math.round(Number(body.durationSeconds) || 120);
  if (mode === "generate" && (totalSeconds < 15 || totalSeconds > 900)) return json({ error: "Durasi harus antara 15 dan 900 detik." }, 400);
  if (mode !== "generate" && !validCurrentDraft(body.currentDraft)) return json({ error: "Data naskah revisi tidak lengkap atau urutan fase tidak valid." }, 400);
  if (mode === "revise-phase" && !PHASES.some((phase) => phase.id === body.targetPhaseId)) return json({ error: "Fase revisi tidak valid." }, 400);
  if (mode === "revise-script" && clean(body.currentScript, 24000).length < 35) return json({ error: "Naskah lengkap belum tersedia." }, 400);
  const revisionInstruction = clean(body.revisionInstruction, 1200);
  if (mode !== "generate" && revisionInstruction.length < 5) return json({ error: "Instruksi revisi terlalu singkat." }, 400);
  const targetAudience = clean(body.targetAudience, 160) || "Pemula umum di Indonesia yang penasaran pada topik ini";
  const requestedMode=clean(body.narrativeMode,40)||"auto",requestedStrategy=clean(body.narrativeStrategy,40)||"auto";
  const validModes=Object.keys(NARRATIVE_MODES) as Array<keyof typeof NARRATIVE_MODES>;
  const validStrategies=Object.keys(NARRATIVE_STRATEGIES) as Array<keyof typeof NARRATIVE_STRATEGIES>;
  if(mode==="generate"&&requestedMode!=="auto"&&!validModes.includes(requestedMode as keyof typeof NARRATIVE_MODES))return json({error:"Pilihan gaya narasi tidak valid."},400);
  if(mode==="generate"&&requestedStrategy!=="auto"&&!validStrategies.includes(requestedStrategy as keyof typeof NARRATIVE_STRATEGIES))return json({error:"Pilihan strategi narasi tidak valid."},400);
  const styleModeId=requestedMode==="auto"||!validModes.includes(requestedMode as keyof typeof NARRATIVE_MODES)?chooseNarrativeMode(ideaContext.category,clean(body.previousNarrativeMode,40)):requestedMode as keyof typeof NARRATIVE_MODES;
  const compatibleStrategies=MODE_STRATEGIES[styleModeId];
  const styleStrategyId=requestedStrategy==="auto"||!validStrategies.includes(requestedStrategy as keyof typeof NARRATIVE_STRATEGIES)?compatibleStrategies[Math.floor(Math.random()*compatibleStrategies.length)]:requestedStrategy as keyof typeof NARRATIVE_STRATEGIES;
  const narrativeStyle={modeId:styleModeId,modeLabel:NARRATIVE_MODES[styleModeId].label,strategyId:styleStrategyId,strategyLabel:NARRATIVE_STRATEGIES[styleStrategyId].label};
  const savedMode = mode !== "generate" && validModes.includes(body.currentDraft?.narrativeStyle?.modeId)
    ? body.currentDraft.narrativeStyle.modeId as keyof typeof NARRATIVE_MODES
    : styleModeId;
  const personaMode = mode === "generate" ? styleModeId : savedMode;
  const savedStrategy = mode !== "generate" && validStrategies.includes(body.currentDraft?.narrativeStyle?.strategyId)
    ? body.currentDraft.narrativeStyle.strategyId as keyof typeof NARRATIVE_STRATEGIES
    : styleStrategyId;
  const styleInstruction = "PERSONA GAYA NARASI (WAJIB DIIKUTI):\n" + NARRATIVE_PERSONAS[personaMode] +
    "\n\nMODE: " + NARRATIVE_MODES[personaMode].label + ". " + NARRATIVE_MODES[personaMode].description +
    "\nSTRATEGI UTAMA: " + NARRATIVE_STRATEGIES[savedStrategy].label + ". " + NARRATIVE_STRATEGIES[savedStrategy].instruction +
    "\nJaga akurasi, sumber, dan kejelasan. Persona ini berlaku untuk seluruh naskah dan revisi; jangan mengubah fakta demi gaya.";
  const wordRange = getWordRange(totalSeconds);
  const phaseWeights = [0.125, 0.208, 0.292, 0.208, 0.167];
  const phaseContract = PHASES.map((phase, index) => {
    const low = Math.round(wordRange.min * phaseWeights[index]);
    const high = Math.round(wordRange.max * phaseWeights[index]);
    return (index + 1) + ". " + phase.title + "\n- Blake Snyder: " + phase.snyder + "\n- Robert McKee: " + phase.mckee + "\n- Fungsi wajib: " + phase.fn + "\n- Alokasi kata indikatif: " + low + "–" + high + " kata.";
  }).join("\n");
  let userPrompt: string;
  if (mode === "generate") {
    const isNews = ideaContext.sourceType === "news" || !!ideaContext.evidenceUrl;
    userPrompt = "Bertindaklah sebagai Educational Storyteller & Motivational Narrator yang ahli mengubah topik rumit menjadi cerita ringan, visual, dan bikin penasaran. Tulis naskah video edukasi atau motivasi berbahasa Indonesia untuk durasi " + totalSeconds + " detik. Rentang editorial utama adalah 90–120 detik (sekitar 220–280 kata); untuk durasi lain, sesuaikan panjang secara proporsional dengan target " + wordRange.min + "–" + wordRange.max + " kata.\n\nIDE TERPILIH: " + ideaTitle + "\nTARGET AUDIENS: " + targetAudience + "\n\nKONTEKS IDE DAN SUMBER:\n" + JSON.stringify(ideaContext) +
      "\n\nHOOK EDUKATIF PILIHAN PENGGUNA (ARAHAN PEMBUKA WAJIB):\n" + (ideaContext.selectedHook?.text ? JSON.stringify(ideaContext.selectedHook) + "\nGunakan hook terpilih sebagai LANDASAN MAKNA dan arah topik pembuka, bukan kewajiban menyalin kalimat mentah. Boleh tulis ulang agar lebih lisan, kuat, dan sesuai persona selama makna inti dan fakta tidak berubah. Untuk Contrarian, ubah pertanyaan akademis menjadi kontras faktual yang tajam jika bahan mendukung; jangan menambahkan klaim baru.\n" : "Tidak ada hook pilihan tersimpan (naskah lama); buat pembuka edukatif berdasarkan ide dan sumber yang tersedia.\n") + "\nRAW SEED & CATATAN RISET INTERNAL FASE 1 (bahan fakta, bukan naskah):\n" + (ideaContext.creativeBrief || "Tidak tersedia. Gunakan konteks sumber/ide yang ada dan jangan mengarang fakta.") + "\nCatatan riset adalah konteks editorial, bukan sumber fakta baru. Pertahankan fakta, batasan bukti, dan ketidakpastian dari sumber. Jika topik berasal dari berita, jelaskan fakta relevan tanpa dramatisasi. Jika topik berupa konsep edukasi umum, jelaskan prinsipnya dengan akurat dan tandai ketidakpastian.\n\nGAYA BAHASA & STORYTELLING:\n- Bahasa VO harus terdengar seperti orang Indonesia berbicara langsung kepada penonton, bukan artikel, makalah, atau pembaca berita formal. Pilih kata sederhana dan natural; hindari diksi seperti 'signifikan', 'dipresentasikan', 'miskonsepsi', 'dengan demikian', 'oleh karena itu', 'dapat disimpulkan', 'merupakan' jika ada padanan lisan yang akurat.
- Baca setiap kalimat seolah diucapkan sekali dengar. Jika terasa seperti bahasa tulisan, sederhanakan. Variasikan ritme; jangan membuat semua kalimat berpola seragam.
- Hindari mengulang judul, hook, atau tesis dengan sinonim untuk menambah panjang. Setiap paragraf harus membawa fakta, penjelasan, konsekuensi, contoh bersumber, atau perubahan pemahaman baru.
- Jangan membuat CTA yang tidak realistis atau tidak relevan dengan konteks; closing boleh berupa refleksi atau pertanyaan yang spesifik.\n- Ubah istilah teknis/abstrak menjadi analogi benda atau kejadian sehari-hari yang akurat. Setiap istilah rumit yang benar-benar diperlukan harus langsung dijelaskan dengan analogi sederhana; jangan memaksakan analogi jika justru menyesatkan.\n- Gunakan micro-hook alami pada perpindahan gagasan/babak, tetapi jangan mengulang pola kalimat atau memakai frasa klise secara berlebihan.\n- Kalimat pendek, jelas, ritmis, mudah dipahami sekali dengar. Satu kalimat membawa satu gagasan utama.\n- Pilih contoh yang dekat dengan target audiens. Contoh hipotetis harus jelas sebagai ilustrasi, bukan fakta nyata.\n- Nada boleh ringan dan penuh rasa ingin tahu, tetapi jangan meremehkan topik sensitif atau membuat klaim sensasional.\n\nSTRUKTUR LIMA BABAK WAJIB — urutan dan fungsi tidak boleh diubah:\n" + phaseContract +
      "\n\nNARRATIVE STYLE RANDOMIZER & STRATEGI WAJIB:\n" + styleInstruction +
      "\n\nALUR EDUKASI / MOTIVASI UNTUK DURASI 120 DETIK (skalakan proporsional untuk durasi lain):\n- 0:00–0:15 | Hook & Open Loop: patahkan mitos atau angkat masalah yang dekat dengan audiens. Tanam satu pertanyaan besar yang spesifik dan jawab di akhir.\n- 0:15–0:40 | Stakes (Kenapa Penting?): jelaskan dampak nyata jika konsep ini tidak dipahami. Jangan menakut-nakuti atau membesar-besarkan risiko.\n- 0:40–1:15 | Core Concept / Insight: jelaskan inti pengetahuan atau prinsip motivasi secara bertahap. Gunakan analogi yang akurat bila diperlukan dan hadirkan satu insight yang benar-benar berguna.\n- 1:15–1:40 | The Twist (Hambatan / Asumsi): tunjukkan miskonsepsi, asumsi pembatas, tantangan nyata, atau keterbatasan yang relevan. Jangan menciptakan konflik atau hambatan palsu.\n- 1:40–2:00 | Payoff & Actionable Step: jawab Open Loop, rangkum perubahan pemahaman atau dorongan yang realistis, lalu beri tepat satu langkah praktis yang aman dan dapat dilakukan audiens.\n- Sisipkan micro-hook lisan hanya jika transisi membutuhkannya; jangan mengulang frasa contoh.
- Jika strategi Contradiction Loop dipilih, jalankan urutan: dua gagasan A dan B yang sama-sama bersumber → pertanyaan hubungan → petunjuk/mekanisme → pengungkapan hubungan → payoff yang menjawab pembuka. Jangan sekadar menyebut dua topik secara berdampingan.\n\nATURAN KUALITAS EDUKASI & MOTIVASI:\n- Akurasi lebih penting daripada dramatisasi. Jangan mengarang fakta, angka, kutipan, studi, mekanisme, definisi, sebab-akibat, atau nasihat.\n- Bedakan fakta mapan, teori/model, hipotesis, dan hal yang masih diperdebatkan. Jangan menyederhanakan sampai maknanya salah.\n- Untuk motivasi, jangan menjanjikan keberhasilan, hasil instan, atau perubahan hidup yang tidak realistis. Jangan menggunakan kisah sukses, kutipan, angka, atau pengalaman seolah nyata jika tidak memiliki sumber. Untuk kesehatan, keuangan, hukum, dan keselamatan, hindari nasihat personal berisiko; berikan prinsip umum yang aman dan batasan yang jelas.\n- Hindari jargon tanpa penjelasan. Jangan menumpuk terlalu banyak konsep; pilih satu gagasan inti dan maksimal beberapa konsep pendukung.\n- Jangan mengulang hook, pertanyaan, analogi, atau definisi pada bagian akhir. Payoff harus menambah pemahaman, bukan mengulang pembukaan.\n- Jangan membuat konflik atau 'All Is Lost' palsu. Pada topik tanpa konflik alami, jadikan babak empat sebagai miskonsepsi, keterbatasan, atau pengecualian yang nyata.\n- Hindari ajakan like/follow dan salam pembuka generik.\n\nFORMAT OUTPUT KONTEN:\n- Model boleh menyusun lima fase internal untuk menjaga fungsi cerita, tetapi hasil yang dibaca pengguna wajib berupa SATU NASKAH UTUH tanpa judul segmen, nomor part, timestamp, atau pemecahan Part 1/Part 2.\n- Lima fase hanya metadata internal. Teks VO seluruh fase harus menyambung mulus menjadi satu manuskrip kontinu.\n- Jangan menyebut nama fase, nama metode, atau istilah teknis penulisan di dalam VO.\n- Tanda baca membantu intonasi dan jeda napas alami. Jangan menulis arahan suara/akting dalam tanda kurung.\n- Fungsi naratif dan sub-beat adalah metadata internal, bukan bagian dari teks VO.\n\nPANJANG & TEMPO:\n- Untuk 90–120 detik, gunakan sekitar 220–280 kata sebagai sasaran umum; untuk durasi lain ikuti kisaran dinamis " + wordRange.min + "–" + wordRange.max + " kata. Target bukan alasan untuk mengulang atau mengarang.\n- Durasi pendek: prioritaskan satu konsep utama. Durasi panjang: tambahkan penjelasan, contoh, bukti, dan batasan yang benar-benar relevan.\n- Jika bahan faktual tidak cukup untuk memenuhi panjang ideal, prioritaskan kebenaran dan keringkasan; beri warning daripada mengisi dengan omong kosong.\n\nBATAS RUANG LINGKUP:\nTugas ini hanya menulis narasi edukasi atau motivasi sesuai ide terpilih. Jangan membuat produksi VO, memilih suara, storyboard, shot list, arahan visual produksi, gambar/video, musik, SFX, subtitle, editing, atau rendering.\n\nQUALITY CONTROL INTERNAL:\nPastikan hook memancing rasa ingin tahu; tujuan belajar jelas; stakes relevan; konsep dijelaskan bertahap; analogi akurat; ada Aha Moment; hambatan atau asumsi ditangani secara jujur; Open Loop terjawab; ada satu langkah praktis; tidak ada repetisi; dan seluruh klaim akurat. Jangan tampilkan checklist atau skor QC.\n\nKELUARAN JSON VALID SAJA: {\"title\":\"...\",\"premise\":\"...\",\"audiencePromise\":\"...\",\"totalSeconds\":" + totalSeconds + ",\"sections\":[{\"id\":\"phase-1\",\"duration\":15,\"script\":\"narasi VO segmen\",\"narrative\":\"fungsi internal\",\"transition\":\"micro-hook/transisi internal\",\"subBeats\":[{\"label\":\"...\"}]}],\"warnings\":[\"...\"]}. sections wajib tepat lima objek berurutan phase-1 sampai phase-5. Total durasi kelima segmen harus tepat " + totalSeconds + " detik.";  } else if (mode === "revise-script") {
    userPrompt = "Revisi narasi edukasi atau motivasi berikut. Pertahankan gaya edukasi dan motivasi:  conversational, anti-gurui, mudah dipahami sekali dengar, dan gunakan analogi sehari-hari yang akurat untuk istilah rumit. Pastikan satu konsep inti atau insight motivasi dijelaskan bertahap, stakes jelas, ada Aha Moment, hambatan atau asumsi ditangani secara jujur, Open Loop terjawab, dan penutup memberi satu langkah praktis. Hilangkan pengulangan dan jangan mengarang fakta. Kembalikan script lengkap dan lima bagian internal berurutan; format JSON wajib memuat script dan sections array tepat lima objek phase-1 sampai phase-5, masing-masing memiliki script, duration, narrative, transition, dan subBeats.\n\nIDE: " + JSON.stringify(ideaContext) +
      "\nTARGET AUDIENS: " + targetAudience + "\nDURASI TARGET: " + totalSeconds + " detik.\nNASKAH SAAT INI:\n" + clean(body.currentScript, 24000) +
      "\nINSTRUKSI PENGGUNA: " + revisionInstruction +
      "\n\nNARRATIVE STYLE PERSONA YANG WAJIB DIPERTAHANKAN:\n" + styleInstruction + "\n\nKERANGKA NARASI LIMA FASE YANG TETAP WAJIB: " + phaseContract + "\nTarget panjang revisi " + wordRange.min + "–" + wordRange.max + " kata. Pertahankan analogi yang akurat, penjelasan bertahap, Aha Moment, asumsi atau hambatan yang relevan, Open Loop yang dibayar, dan satu langkah praktis. Jangan memaksakan konflik atau tragedi." +
      "\n\nRuang lingkup hanya penulisan naskah. Jangan menulis arahan produksi VO, storyboard, shot list, visual, musik, sound effect, subtitle, editing, atau rendering. Keluarkan JSON valid saja berbentuk {\"script\":\"naskah lengkap hasil revisi\",\"sections\":[{\"id\":\"phase-1\",\"duration\":20,\"script\":\"teks fase\",\"narrative\":\"catatan internal\",\"transition\":\"jembatan internal\",\"subBeats\":[{\"label\":\"beat\"}]}]}. Sections harus tepat lima objek sesuai urutan phase-1 sampai phase-5.";
  } else {
    const index = PHASES.findIndex((phase) => phase.id === body.targetPhaseId);
    const currentSection = body.currentDraft.sections[index];
    const surrounding = body.currentDraft.sections.map((section: any, i: number) => ({ phase: PHASES[i].title, script: i === index ? "[BAGIAN YANG DIREVISI]" : clean(section.script, 4000) }));
    userPrompt = "Revisi hanya satu fase naskah berikut sesuai instruksi pengguna. Jangan mengubah atau menulis ulang fase lain.\n\nIDE: " + JSON.stringify(ideaContext) +
      "\nTARGET AUDIENS: " + targetAudience + "\nFASE TARGET: " + PHASES[index].title + "\nPASANGAN WAJIB: Blake Snyder " + PHASES[index].snyder + "; Robert McKee " + PHASES[index].mckee +
      "\nFUNGSI: " + PHASES[index].fn + "\nDURASI FASE: " + currentSection.duration + " detik." +
      "\nNASKAH FASE SAAT INI: " + clean(currentSection.script, 12000) +
      "\nKONTEKS FASE LAIN (hanya untuk kesinambungan, jangan diubah): " + JSON.stringify(surrounding) +
      "\nINSTRUKSI PENGGUNA: " + revisionInstruction +
      "\n\nPertahankan prinsip Educational & Motivational Storytelling: bahasa conversational dan anti-gurui; jelaskan istilah rumit dengan analogi sehari-hari yang akurat; buat micro-hook jika diperlukan; jaga satu konsep utama tetap jelas. Jika merevisi fase 1, tanam satu pertanyaan belajar yang spesifik; fase 2 jelaskan stakes bagi audiens; fase 3 berikan penjelasan bertahap dan Aha Moment; fase 4 tangani miskonsepsi, asumsi pembatas, atau hambatan yang benar-benar ada tanpa konflik palsu; fase 5 jawab Open Loop dan berikan satu langkah praktis. Jangan menambahkan fakta, studi, angka, atau nasihat yang tidak ada di konteks." +
      "\n\nNARRATIVE STYLE PERSONA YANG WAJIB DIPERTAHANKAN:\n" + styleInstruction + "\n\nPertahankan fase tetap sesuai fungsi dan pasangan tekniknya. Jangan menambah VO produksi, visual direction, storyboard, sound, subtitle, editing atau rendering. Keluarkan JSON valid saja berbentuk {\"section\":{\"script\":\"...\",\"narrative\":\"...\",\"transition\":\"...\",\"subBeats\":[{\"label\":\"...\"}]}}.";
  }
  try {
    const maxTokens = mode === "generate" ? Math.min(MAX_OUTPUT_TOKENS, Math.max(1800, Math.ceil(totalSeconds * 5.5))) : mode === "revise-script" ? 3200 : 1600;
    let result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: "Anda adalah Educational Storyteller & Motivational Narrator profesional. Ubah konsep rumit menjadi penjelasan ringan, visual, akurat, dan membuat penasaran untuk audiens Indonesia. Gunakan bahasa lisan conversational, analogi sehari-hari yang tidak menyesatkan, micro-hook, Aha Moment, pengolahan hambatan atau asumsi yang nyata, dan satu langkah praktis. Patuhi lima fungsi fase edukasi secara berurutan. Jangan menggurui, jangan mengarang fakta/studi/angka/kutipan, jangan menyederhanakan sampai salah, dan jangan mengulang kalimat. Untuk revisi, pertahankan fakta dan struktur yang sudah benar." },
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
          { role: "system", content: "Anda editor naskah senior. Perbaiki struktur dan panjang tanpa mengorbankan akurasi. WAJIB pertahankan persona serta strategi narasi yang tercantum di prompt pengguna, termasuk hook yang sesuai persona, bahasa VO natural, anti-repetisi, dan payoff yang relevan. Jangan mengarang fakta. Keluarkan JSON valid saja." },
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
        const issues = narrativeQualityIssues(candidateSections, personaMode, savedStrategy);
        if (issues.length > 0) {
          const repairPrompt = "Revisi kualitas naskah berikut. Pertahankan lima fase, durasi target " + totalSeconds + " detik, dan semua fakta yang tersedia. Jangan menambah fakta baru. Pertahankan persona " + NARRATIVE_MODES[personaMode].label + " serta strategi " + NARRATIVE_STRATEGIES[savedStrategy].label " + " secara nyata, bukan hanya label. Perkuat hook sesuai persona; ubah diksi formal menjadi bahasa VO sehari-hari; hapus pengulangan gagasan; buat closing kontekstual; dan pastikan payoff menjawab pembuka dengan wawasan baru. Untuk Contrarian, jangan mengarang kepercayaan publik—pakai kontras faktual yang tersedia. Untuk Contradiction Loop, tunjukkan dua gagasan bersumber, pertanyaan hubungan, mekanisme, lalu pengungkapan/payoff. Jika sumber tidak mendukung, jangan paksakan. Setiap kalimat harus menambah informasi, sebab-akibat, konsekuensi, atau perkembangan; jangan sekadar mengganti kata dengan sinonim. Target panjang " + wordRange.min + "–" + wordRange.max + " kata. Masalah: " + issues.join(" ") + "\n\nNARRATIVE STYLE PERSONA YANG WAJIB DIPERTAHANKAN:\n" + styleInstruction + "\nIDE/KONTEKS: " + JSON.stringify(ideaContext) + "\nNASKAH: " + JSON.stringify(candidateSections) + "\nKembalikan JSON valid dengan sections tepat lima objek berurutan phase-1 sampai phase-5; pertahankan field script, duration, narrative, transition, subBeats.";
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
          qualityWarnings = narrativeQualityIssues(candidateSections, personaMode, savedStrategy);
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
          sections, totalSeconds, narrativeStyle,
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
