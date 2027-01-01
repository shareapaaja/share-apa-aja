interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const MAX_OUTPUT_TOKENS = 5000;
const PHASES = [
  { id: "phase-1", title: "Hook & Open Loop", snyder: "Opening Image", mckee: "Inciting Incident", fn: "Buka dengan mitos, pertanyaan, fakta mengejutkan, atau masalah yang relevan; tanam satu pertanyaan belajar yang spesifik untuk dijawab di akhir." },
  { id: "phase-2", title: "Stakes: Kenapa Ini Penting?", snyder: "Save the Cat", mckee: "Object of Desire", fn: "Bangun keterhubungan dengan pengalaman audiens dan jelaskan konsekuensi jika konsep ini tidak dipahami; tetapkan tujuan belajar yang jelas." },
  { id: "phase-3", title: "Core Concept & Aha Moment", snyder: "Fun & Games", mckee: "Progressive Complications", fn: "Uraikan konsep secara bertahap dengan analogi sehari-hari yang akurat; setiap beat menambah pemahaman hingga muncul Aha Moment." },
  { id: "phase-4", title: "The Twist: Hambatan atau Asumsi", snyder: "All Is Lost", mckee: "The Gap", fn: "Tunjukkan miskonsepsi, asumsi pembatas, atau tantangan nyata yang relevan; jangan memaksakan tragedi atau konflik palsu." },
  { id: "phase-5", title: "Payoff & Actionable Step", snyder: "Final Image", mckee: "Value Shift", fn: "Jawab Open Loop secara tuntas, tunjukkan perubahan pemahaman, lalu berikan satu langkah praktis yang relevan dan aman dilakukan audiens." },
] as const;
const NARRATIVE_MODES = {
 detective_mystery:{label:"Detective / Mystery",description:"Susun petunjuk investigasi bersumber, tahan pengungkapan inti edukasi sampai 25% terakhir, lalu jawab misteri dengan jelas. Jangan menunda informasi keselamatan atau fakta penting."},
 object_pov:{label:"Object POV",description:"Objek/subjek utama menjadi narator orang pertama secara konsisten. Jelaskan mekanisme secara akurat; pengalaman batin rekaan harus jelas sebagai dramatisasi."},
 contrarian:{label:"Contrarian",description:"Buka dengan kontras faktual yang tajam dan bersumber. Tantang klaim atau ekspektasi yang benar-benar ada; jangan menciptakan opini mayoritas atau mitos."},
 raw_slice_of_life:{label:"Raw Slice-of-Life",description:"Gunakan obrolan sehari-hari yang jujur, lugas, sedikit satir, tidak puitis, tidak dramatis, dan tanpa motivasi klise."},
} as const;
const NARRATIVE_PERSONAS = {
 detective_mystery: [
  "GAYA NARASI: DETECTIVE / MYSTERY",
  "- Jadikan satu pertanyaan faktual sebagai misteri utama. Buka dengan petunjuk atau kejanggalan yang benar-benar ada di sumber.",
  "- Pada sekitar 75% awal, berikan petunjuk dan singkirkan dugaan bertahap; jangan membocorkan jawaban inti atau mekanisme edukasi terlalu dini.",
  "- Ungkap inti edukasi dan mekanismenya pada 25% terakhir, lalu jawab pertanyaan pembuka dengan tegas. Jangan berhenti sebagai cliffhanger.",
  '- Gunakan transisi investigasi secara wajar seperti "Anehnya...", "Tapi begitu diteliti lebih dalam...", atau "Petunjuk berikutnya justru..."; jangan mengulang formula.',
  "- Jaga rasa penasaran tanpa sensasi palsu atau detail yang tidak didukung.",
  "- Peringatan, risiko, dan langkah perlindungan harus disampaikan segera saat relevan; jangan menahannya demi misteri.",
 ].join("\n"),
 contrarian: [
  "GAYA NARASI: CONTRARIAN (KONTRAS FAKTUAL)",
  "- Dua kalimat pertama harus menyajikan kontras konkret dan tajam; jangan mulai dengan pertanyaan akademis, definisi, atau pengantar.",
  "- Susun alur: klaim/ekspektasi yang benar-benar tercatat → fakta sumber yang mengoreksi atau memperumitnya → bukti/alasan → implikasi proporsional.",
  "- Jangan mengklaim 'semua orang', 'kebanyakan orang', atau 'banyak orang percaya' tanpa bukti eksplisit. Jangan menciptakan mitos agar bisa dibantah.",
  "- Jika tidak ada kepercayaan umum yang terbukti, gunakan kontras sahih seperti tujuan vs hasil tercatat, tampilan vs proses, atau dua fakta yang berbeda.",
  "- Nada tegas, cerdas, sedikit provokatif, dan lisan. Kalimat pendek lebih baik daripada jargon.",
  "- Jangan mengubah korelasi menjadi sebab-akibat atau membesar-besarkan data. Jika bukti lemah, akui batasnya.",
 ].join("\n"),
 object_pov: [
  "GAYA NARASI: OBJECT POV (OBJEK MENJADI NARATOR)",
  '- Objek/subjek utama WAJIB berbicara sebagai "gue" atau "aku" sejak hook dan menjadi narator utama sepanjang naskah.',
  "- Pertahankan identitas suara objek pada kelima fase. Jelaskan apa yang objek lakukan atau alami sebagai proses yang bisa diterangkan.",
  "- Terangkan mekanisme edukasi melalui tindakan/perubahan objek dengan analogi akurat; jangan memberi objek kesadaran atau emosi sebagai fakta.",
  "- Jika objek tidak benar-benar bisa berbicara/merasakan, perlakukan sudut pandang sebagai dramatisasi kreatif, bukan kesaksian ilmiah.",
  "- Adaptasi hook Fase 1 ke orang pertama tanpa mengubah makna, inti edukasi, atau fakta.",
 ].join("\n"),
 raw_slice_of_life: [
  "GAYA NARASI: RAW SLICE-OF-LIFE",
  "- Tulis seperti teman ngobrol yang jujur: santai, lugas, dekat dengan kebiasaan sehari-hari, dan boleh sedikit satir.",
  "- Gunakan detail keseharian yang relevan; jangan menciptakan pengalaman pribadi nyata atau kejadian yang tidak ada di sumber.",
  "- Hindari bahasa puitis, metafora berlapis, kalimat heroik, dramatisasi, dan motivasi klise tanpa konteks.",
  "- Jangan terdengar seperti pidato, iklan, atau artikel formal. Humor muncul dari pengamatan, bukan lelucon paksa.",
  "- Letakkan fakta/insight edukasi sebagai tamparan halus di bagian akhir: sederhana, tepat, dan tidak menggurui.",
  "- Jangan menambahkan CTA generik atau arahan musik/produksi.",
 ].join("\n"),
} as const;
const NARRATIVE_STRATEGIES = {
 in_media_res:{label:"In Media Res",instruction:"Mulai dari tengah aksi/kejadian konkret seolah penonton masuk saat sesuatu sedang berlangsung. Kalimat pertama memuat tindakan, perubahan, atau konsekuensi spesifik yang didukung konteks; setelah itu baru beri konteks. Hindari salam, pengantar, definisi, dan pembuka generik."},
 trojan_horse:{label:"Trojan Horse",instruction:"Sembunyikan kemasan pelajaran di balik situasi, humor, teka-teki, pengalaman, atau konflik kecil yang menarik. Jangan mengumumkan pelajaran pada pembukaan. Bangun rasa ingin tahu, lalu ungkap makna edukasi/motivasi secara natural dengan payoff nyata. Bukan clickbait dan bukan menunda informasi keselamatan."},
 pov_narrative:{label:"POV Narrative",instruction:"Pilih satu sudut pandang orang pertama yang relevan (orang, saksi, pengguna, hewan, atau subjek proses) dan pertahankan dari awal sampai akhir. Pengalaman rekaan harus diberi bingkai dramatisasi; jangan mengklaim pengalaman, dialog, atau pikiran sebagai fakta. Jika persona Object POV aktif, objek itu sendiri menjadi narator."},
 contradiction_loop:{label:"Contradiction Loop",instruction:"Bangun loop yang bisa dibuktikan: (1) perkenalkan dua fakta/gagasan A dan B yang tampak bertolak belakang atau tidak berkaitan; (2) tanam pertanyaan spesifik tentang hubungan keduanya; (3) berikan petunjuk bertahap; (4) jelaskan mekanisme penghubung yang didukung sumber; (5) ungkap hubungan dan beri payoff yang mengubah cara pandang. A dan B harus punya dasar sumber. Jangan memilih pasangan acak, menciptakan kontradiksi palsu, atau mengubah korelasi menjadi sebab-akibat. Jika sumber hanya mendukung satu gagasan, jangan memaksakan loop; gunakan kontras internal yang benar-benar ada dan nyatakan batasnya."},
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
  const scripts = sections.map((section) => clean(section?.script, 12000));
  const sentences: Array<{ phase: number; text: string }> = [];
  scripts.forEach((script, index) => {
    const parts = script.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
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
  const fullText = scripts.join(" ");
  const openingText = scripts[0].slice(0, 520);
  const firstTwo = (scripts[0].match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).slice(0, 2).join(" ");
  if (opening && ending && tokenSimilarity(opening, ending) >= 0.48) issues.push("Penutup terlalu mirip dengan pembukaan dan belum memberi payoff atau perubahan pemahaman.");
  if (/\b(dengan demikian|oleh karena itu|dapat disimpulkan|signifikan|dipresentasikan|miskonsepsi|alternatif|mempengaruhi|merupakan)\b/i.test(fullText)) issues.push("Ada diksi formal/akademis yang berpotensi kaku untuk VO; ubah menjadi bahasa percakapan yang natural tanpa mengubah makna.");
  if (/\b(mari kita mulai dengan mengunjungi|jangan lupa like|follow untuk|sampai jumpa)\b/i.test(scripts[4])) issues.push("Penutup memakai CTA generik yang belum tentu realistis; ganti dengan refleksi, pertanyaan, atau tindakan yang relevan.");
  const repeated = sentences.filter((item, index) => sentences.slice(0, index).some((prior) => tokenSimilarity(prior.text, item.text) >= 0.58));
  if (repeated.length >= 2) issues.push("Ada beberapa kalimat yang mengulang gagasan meski susunan katanya berbeda; setiap paragraf harus membawa informasi atau perkembangan baru.");

  const genericOpening = /^\s*(tahukah kamu|pernahkah kamu|hari ini kita akan|di video kali ini|mari kita bahas|mengapa|bagaimana|apa itu|kenapa)\b/i.test(firstTwo);
  if (modeId === "detective_mystery") {
    if (!/\b(petunjuk|anehnya|ternyata|jejak|kejanggalan|jawabannya|rahasianya|yang sebenarnya)\b/i.test(scripts[0] + " " + scripts[1])) {
      issues.push("Detective/Mystery belum menanam petunjuk atau kejanggalan investigasi sejak awal.");
    }
    if (!/\b(jawabannya|rahasianya|ternyata|penyebabnya|kuncinya|inti sebenarnya|yang terjadi adalah)\b/i.test(scripts[4])) {
      issues.push("Pengungkapan inti edukasi Detective/Mystery harus hadir jelas pada bagian akhir, bukan berhenti sebagai cliffhanger.");
    }
  }
  if (modeId === "contrarian") {
    if (/^\s*(mengapa|bagaimana|apa itu|kenapa)\b/i.test(openingText)) issues.push("Hook Contrarian masih berupa pertanyaan akademis; mulai dengan kontras konkret yang didukung bahan.");
    if (/\b(beberapa orang mungkin berpikir|banyak orang percaya|orang-orang mengira)\b/i.test(openingText)) issues.push("Pembukaan menyebut kepercayaan publik tanpa bukti eksplisit; ganti dengan kontras faktual dari sumber.");
    if (!/\b(padahal|justru|sebaliknya|berbeda dengan|sementara itu|bukan .* melainkan|yang terjadi)\b/i.test(firstTwo)) {
      issues.push("Kontras khas Contrarian belum terasa pada dua kalimat pembuka.");
    }
  }
  if (modeId === "object_pov") {
    const firstPersonCount = (fullText.match(/\b(aku|gue|saya)\b/gi) || []).length;
    if (firstPersonCount < 3 || !/\b(aku|gue|saya)\b/i.test(firstTwo)) {
      issues.push("Object POV belum konsisten memakai suara orang pertama sejak hook dan sepanjang naskah.");
    }
    if (!/\b(aku|gue|saya)\b.{0,90}\b(adalah|ini|sedang|punya|bisa|terjadi|merasakan|mengalami)\b/i.test(firstTwo)) {
      issues.push("Hook Object POV perlu memperkenalkan identitas atau sudut pandang objek secara lebih jelas.");
    }
  }
  if (modeId === "raw_slice_of_life") {
    if (/\b(semesta|takdir|cahaya kehidupan|perjalanan hidup|badai kehidupan|ukiran waktu|di relung hati|jangan pernah menyerah|raihlah mimpimu)\b/i.test(fullText)) {
      issues.push("Raw Slice-of-Life memakai bahasa puitis atau motivasi klise; ganti dengan observasi sehari-hari yang lugas.");
    }
    if (/\b(dengan demikian|oleh karena itu|dapat disimpulkan|signifikan|merupakan)\b/i.test(fullText)) {
      issues.push("Raw Slice-of-Life terdengar terlalu formal; ubah menjadi obrolan jujur yang natural.");
    }
  }

  if (strategyId === "in_media_res" && genericOpening) {
    issues.push("In Media Res belum dimulai di tengah aksi/kejadian; ganti pembuka generik dengan momen konkret yang didukung konteks.");
  }
  if (strategyId === "trojan_horse" && /^(topik ini|video ini|hari ini kita akan|kita akan belajar|pada dasarnya|secara umum)\b/i.test(firstTwo.trim())) {
    issues.push("Trojan Horse terlalu cepat mengumumkan pelajaran; mulai dari situasi atau rasa ingin tahu sebelum payoff edukasi.");
  }
  if (strategyId === "pov_narrative") {
    if (!/\b(aku|gue|saya|kami|kita)\b/i.test(firstTwo)) {
      issues.push("POV Narrative belum menetapkan sudut pandang orang pertama sejak pembukaan.");
    }
    if ((fullText.match(/\b(aku|gue|saya|kami|kita)\b/gi) || []).length < 3) {
      issues.push("POV Narrative perlu mempertahankan sudut pandang orang pertama, bukan hanya menggunakannya sekali.");
    }
  }
  if (strategyId === "contradiction_loop") {
    if (!/\b(padahal|justru|sebaliknya|berbeda|sementara|bertolak belakang|tampak tidak berkaitan)\b/i.test(firstTwo)) {
      issues.push("Contradiction Loop belum memperkenalkan kontras dua gagasan pada pembukaan.");
    }
    if (!/\b(ternyata|kuncinya|hubungannya|yang menghubungkan|di sinilah|sebenarnya|jawabannya)\b/i.test(scripts[4])) {
      issues.push("Contradiction Loop belum mengungkap hubungan dan payoff secara jelas pada bagian akhir.");
    }
  }
  return [...new Set(issues)];
}

function validCurrentDraft(value: any): boolean {
  return !!value && Array.isArray(value.sections) && value.sections.length === 5 &&
    value.sections.every((section: any, index: number) => section?.id === PHASES[index].id && typeof section.script === "string" && section.script.length > 0);
}

function parseJsonObjectText(raw: string): any {
  const text = raw.trim().replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "").trim();
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch {}
  const start = text.indexOf("{");
  if (start < 0) throw new Error("Respons model tidak berisi objek JSON.");
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < text.length; i += 1) {
    const char = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"' ) inString = false;
      continue;
    }
    if (char === '"' ) inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        const parsed = JSON.parse(text.slice(start, i + 1));
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
        break;
      }
    }
  }
  throw new Error("Objek JSON dari model terpotong atau sintaksnya tidak valid.");
}
function extractModelJson(result: any): any {
  if (!result || typeof result !== "object") throw new Error("Respons model kosong atau bukan objek.");
  const candidates: string[] = [];
  const seen = new Set<object>();
  const preferred = ["response","text","output_text","generated_text","content","completion","generatedText","outputText","message"];
  const walk = (value: any, depth = 0, key = ""): void => {
    if (depth > 7 || value == null) return;
    if (typeof value === "string") {
      if (value.trim() && (preferred.includes(key) || value.includes("{") || value.includes("\`\`\`"))) candidates.push(value);
      return;
    }
    if (typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) { for (const item of value) walk(item, depth + 1, key); return; }
    for (const field of preferred) if (Object.prototype.hasOwnProperty.call(value, field)) walk(value[field], depth + 1, field);
    for (const [field, child] of Object.entries(value)) {
      if (!preferred.includes(field) && !["usage","timings","metrics","logprobs"].includes(field) && child && typeof child === "object") walk(child, depth + 1, field);
    }
  };
  walk(result);
  let lastError: unknown;
  for (const candidate of [...new Set(candidates)]) {
    try { const parsed = parseJsonObjectText(candidate); if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed; }
    catch (error) { lastError = error; }
  }
  const finishReason = clean(result?.choices?.[0]?.finish_reason ?? result?.finish_reason ?? result?.stop_reason ?? result?.status, 80);
  if (candidates.length === 0) throw new Error("Model tidak mengirim teks keluaran yang dapat dibaca. Status: " + (finishReason || "tidak tersedia") + ".");
  if (lastError instanceof Error && /terpotong|tidak valid/i.test(lastError.message)) throw new Error("Keluaran model terdeteksi terpotong atau JSON-nya tidak valid. Status: " + (finishReason || "tidak tersedia") + ".");
  throw new Error("Model mengirim teks, tetapi tidak ditemukan objek JSON valid. Status: " + (finishReason || "tidak tersedia") + ".");
}
function getSections(parsed: any): any[] { if (Array.isArray(parsed?.sections)) return parsed.sections; if (Array.isArray(parsed?.phases)) return parsed.phases; if (parsed?.sections && typeof parsed.sections === "object") return PHASES.map((phase, index) => parsed.sections[phase.id] || parsed.sections["phase" + (index + 1)] || null); return PHASES.map((phase, index) => parsed?.[phase.id] || parsed?.["phase" + (index + 1)] || null); }
function normalizeCreativeDirection(raw: any, ideaContext: any, narrativeStyle: any) {
  let brief: any = {};
  try { brief = JSON.parse(ideaContext.creativeBrief || "{}"); } catch {}
  const sourceEmotion = brief?.emotion || {};
  const primaryMood = clean(raw?.primaryMood, 100) || clean(sourceEmotion.primary, 100) || "curious";
  const supportingSource = Array.isArray(raw?.supportingMoods) ? raw.supportingMoods : Array.isArray(sourceEmotion.supporting) ? sourceEmotion.supporting : [];
  const supportingMoods = supportingSource.map((item: unknown) => clean(item, 80)).filter(Boolean).slice(0, 5);
  const defaults = [
    { phaseId: "phase-1", emotion: "curiosity", intensity: 7, performanceIntent: "Open with clear curiosity and a precise hook.", visualIntent: "Show the concrete event or subject behind the hook.", soundIntent: "Use a restrained opening accent that invites attention." },
    { phaseId: "phase-2", emotion: "concern", intensity: 6, performanceIntent: "Make the stakes understandable and human.", visualIntent: "Show who or what is affected without exaggeration.", soundIntent: "Build a grounded atmosphere beneath the narration." },
    { phaseId: "phase-3", emotion: "focused", intensity: 5, performanceIntent: "Explain clearly with varied emphasis and conversational pacing.", visualIntent: "Use concrete explanatory actions and details.", soundIntent: "Use tactile, contextual details and keep space for VO." },
    { phaseId: "phase-4", emotion: "tension", intensity: 7, performanceIntent: "Increase tension only where the facts support a complication.", visualIntent: "Show the real obstacle, contrast, or turning point.", soundIntent: "Add a purposeful build or accent at the turning point." },
    { phaseId: "phase-5", emotion: "reflective", intensity: 5, performanceIntent: "Resolve warmly and land the takeaway with conviction.", visualIntent: "End on a meaningful consequence, insight, or practical action.", soundIntent: "Resolve the music naturally without an artificial climax." }
  ];
  const journey = defaults.map((fallback, index) => {
    const candidate = Array.isArray(raw?.emotionalJourney) ? raw.emotionalJourney.find((item: any) => item?.phaseId === fallback.phaseId) || raw.emotionalJourney[index] : null;
    return {
      phaseId: fallback.phaseId,
      emotion: clean(candidate?.emotion, 80) || fallback.emotion,
      intensity: Math.max(1, Math.min(10, Math.round(Number.isFinite(Number(candidate?.intensity)) ? Number(candidate.intensity) : fallback.intensity))),
      performanceIntent: clean(candidate?.performanceIntent, 240) || fallback.performanceIntent,
      visualIntent: clean(candidate?.visualIntent, 240) || fallback.visualIntent,
      soundIntent: clean(candidate?.soundIntent, 240) || fallback.soundIntent
    };
  });
  const list = (value: unknown, fallback: string[]) => (Array.isArray(value) ? value : fallback).map((item: unknown) => clean(item, 240)).filter(Boolean).slice(0, 6);
  return {
    schemaVersion: "1.0-creative-direction",
    primaryMood,
    supportingMoods,
    storytellingStyle: clean(raw?.storytellingStyle, 120) || clean(narrativeStyle?.modeLabel, 120) || "documentary_cinematic",
    emotionalJourney: journey,
    continuityNotes: list(raw?.continuityNotes, ["Pertahankan identitas cerita dan perkembangan emosi dari pembukaan sampai payoff."]),
    factualGuardrails: list(raw?.factualGuardrails, Array.isArray(brief?.handoff?.claimsToAvoid) ? brief.handoff.claimsToAvoid : ["Jangan mengubah ketidakpastian sumber menjadi kepastian.", "Jangan menciptakan konflik, dampak, atau reaksi yang tidak didukung sumber."])
  };
}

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
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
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
    "\n\nATURAN KOMBINASI: Persona mengatur identitas suara, sikap, dan rasa bahasa; strategi mengatur cara cerita dibuka, dibangun, dan dibayar. Keduanya wajib tampak sekaligus. Jika ada ketegangan, gabungkan tanpa menghapus salah satunya. Jangan mengganti persona atau strategi saat revisi, retry, atau repair." +
    "\nJaga akurasi, sumber, dan kejelasan. Persona dan strategi berlaku untuk seluruh naskah dan semua jenis revisi; jangan mengubah fakta demi gaya.";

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
    userPrompt = `Bertindaklah sebagai Educational Storyteller & Motivational Narrator profesional. Tulis naskah video berbahasa Indonesia untuk durasi ${totalSeconds} detik dengan target ${wordRange.min}–${wordRange.max} kata. Utamakan kualitas, akurasi, dan bahasa VO natural daripada memaksakan durasi.

IDE TERPILIH: ${ideaTitle}
TARGET AUDIENS: ${targetAudience}
KONTEKS IDE DAN SUMBER:
${JSON.stringify(ideaContext)}

HOOK EDUKATIF PILIHAN PENGGUNA:
${ideaContext.selectedHook?.text ? JSON.stringify(ideaContext.selectedHook) + "\nGunakan hook sebagai LANDASAN MAKNA, bukan kewajiban menyalin kalimat mentah. Boleh tulis ulang agar lebih lisan, kuat, dan sesuai persona selama makna inti dan fakta tidak berubah. Untuk Contrarian, ubah pertanyaan akademis menjadi kontras faktual yang tajam jika bahan mendukung; jangan menambahkan klaim baru." : "Tidak ada hook pilihan tersimpan; buat pembuka edukatif berdasarkan ide dan sumber yang tersedia."}

RAW SEED & CATATAN RISET INTERNAL:
${ideaContext.creativeBrief || "Tidak tersedia. Gunakan konteks sumber/ide yang ada dan jangan mengarang fakta."}
Catatan riset adalah konteks editorial, bukan sumber fakta baru. Pertahankan fakta, batasan bukti, dan ketidakpastian. Jangan mengarang dampak, opini publik, sebab-akibat, angka, atau pengalaman.

CREATIVE BLUEPRINT & EMOTIONAL JOURNEY (WAJIB):
- Tetapkan primaryMood dan supportingMoods berdasarkan karakter cerita dan sumber, bukan sensasi yang tidak didukung fakta.
- Rancang emotionalJourney lima fase yang berkembang secara logis: hook, stakes, penjelasan inti, turning point, payoff. Jangan gunakan satu mood datar untuk seluruh video.
- Untuk setiap fase, isi emotion, intensity 1–10, performanceIntent, visualIntent, dan soundIntent. Arahan ini menjadi kontrak lintas Phase 3, 4, dan 5.
- Narasi harus terasa ekspresif lewat pilihan kata, ritme kalimat, kontras, dan penekanan gagasan; jangan mengandalkan tanda seru atau dramatisasi kosong.
- Untuk berita dan isu sensitif, jangan mengarang perasaan, tindakan, atau pengalaman korban/subjek. Emosi mengatur cara bercerita, bukan mengubah fakta.
- Pertahankan continuityNotes dan factualGuardrails agar seluruh fase menjaga identitas cerita dan batas bukti.

GAYA BAHASA & VO:
ATURAN PENULISAN & FORMATTING SKRIP UNTUK VOICE OVER:
- Gunakan spoken Indonesian yang hangat dan natural; pilih diksi sehari-hari seperti kelihatan, bisa aja, ternyata, nggak, dan pas jika sesuai konteks.
- Hindari diksi artikel formal seperti "memenuhi ketentuan ini", "oleh karena itu", "tersebut", dan "merupakan" jika ada padanan lisan yang akurat.
- Usahakan maksimal 12–15 kata per kalimat. Pecah kalimat majemuk panjang tanpa menghilangkan hubungan logis atau fakta.
- Jangan memakai ALL CAPS untuk kata biasa; pertahankan singkatan resmi seperti BPOM, AI, dan UMKM.
- Jangan mengubah fakta, angka, satuan, urutan, atau tingkat kepastian. Penulisan angka untuk pelafalan akan ditangani di Fase 3.
- Naskah utama harus tetap bersih untuk subtitle. Jangan menumpuk elipsis atau tanda seru di naskah utama; jeda dan penekanan khusus TTS ditambahkan pada field ttsText di Fase 3.
- Tulis seperti orang Indonesia berbicara langsung kepada penonton, bukan artikel, makalah, atau pembaca berita formal.
- Pilih kata sederhana dan natural. Hindari diksi kaku seperti "signifikan", "dipresentasikan", "miskonsepsi", "dengan demikian", "oleh karena itu", "dapat disimpulkan", dan "merupakan" jika ada padanan lisan yang akurat.
- Baca setiap kalimat seolah diucapkan sekali dengar. Jika terasa seperti bahasa tulisan, sederhanakan. Variasikan ritme.
- Kalimat pendek, jelas, dan mudah dipahami sekali dengar. Satu kalimat membawa satu gagasan utama.
- Jangan mengulang judul, hook, atau tesis dengan sinonim untuk menambah panjang. Setiap paragraf harus membawa fakta, penjelasan, konsekuensi, contoh bersumber, atau perubahan pemahaman baru.
- Jangan membuat CTA yang tidak realistis atau tidak relevan; closing boleh berupa refleksi atau pertanyaan spesifik.
- Analogi harus akurat. Contoh hipotetis harus jelas sebagai ilustrasi, bukan fakta nyata.

STRUKTUR LIMA BABAK WAJIB:
${phaseContract}

NARRATIVE STYLE RANDOMIZER & STRATEGI WAJIB:
${styleInstruction}
Jika strategi Contradiction Loop dipilih, jalankan urutan: dua gagasan A dan B yang sama-sama bersumber → pertanyaan spesifik tentang hubungan → petunjuk/mekanisme → pengungkapan hubungan → payoff yang menjawab pembuka. Jangan sekadar menyebut dua topik berdampingan. Jika bahan tidak mendukung dua gagasan, jangan memaksakan hubungan palsu.

ALUR EDUKASI / MOTIVASI:
- Hook & Open Loop: buka dengan konflik, kontras, kejadian, atau fakta spesifik yang benar-benar didukung konteks. Hindari pembuka akademis dan generik.
- Stakes: jelaskan mengapa topik relevan tanpa membesar-besarkan dampak.
- Core Concept: jelaskan inti pengetahuan secara bertahap dengan contoh/analogi akurat.
- Twist: tunjukkan asumsi, keterbatasan, atau hambatan yang nyata; jangan ciptakan konflik palsu.
- Payoff: jawab Open Loop dan berikan perubahan pemahaman atau satu langkah praktis yang realistis.

ATURAN KHUSUS CONTRARIAN:
- Kontras harus terasa sejak 1–2 kalimat pertama.
- Bangun argumen dari klaim pembanding yang benar-benar tercatat di sumber/konteks, fakta yang mengoreksinya, lalu bukti/alasan yang menjelaskan perbedaan.
- Jika sumber tidak membuktikan adanya kepercayaan umum, jangan menulis "banyak orang percaya", "orang-orang mengira", atau menciptakan mitos. Gunakan kontras faktual yang tersedia seperti ekspektasi vs kejadian atau tujuan vs cara.
- Nada tegas, cerdas, sedikit provokatif, tetapi tidak agresif tanpa alasan. Jangan mengubah korelasi menjadi sebab-akibat.
- Jika bahan tidak mendukung pembantahan kuat, nyatakan batas informasi dengan jujur.

ATURAN KUALITAS:
- Akurasi lebih penting daripada dramatisasi. Jangan mengarang fakta, angka, kutipan, studi, mekanisme, definisi, sebab-akibat, atau nasihat.
- Bedakan fakta, teori, hipotesis, dan hal yang belum diketahui.
- Jangan menumpuk konsep; pilih satu gagasan inti dan beberapa pendukung.
- Payoff harus menambah pemahaman, bukan mengulang pembukaan.
- Jika bahan faktual tidak cukup untuk memenuhi panjang ideal, prioritaskan kebenaran dan keringkasan; masukkan warning daripada mengisi dengan omong kosong.
- Hindari ajakan like/follow dan salam pembuka generik.

FORMAT OUTPUT:
- Hasil yang dibaca pengguna wajib SATU NASKAH UTUH, tanpa judul segmen, nomor part, timestamp, atau pemecahan part.
- Lima fase hanya metadata internal; teks VO harus menyambung mulus.
- Jangan menyebut nama fase/metode di dalam VO.
- Jangan menulis arahan produksi VO, storyboard, shot list, visual, musik, SFX, subtitle, editing, atau rendering.

QUALITY CONTROL INTERNAL:
Pastikan hook sesuai persona; stakes relevan; konsep berkembang; bahasa lisan natural; tidak ada repetisi; strategi benar-benar dijalankan; semua klaim akurat; payoff menjawab pembuka; dan closing realistis. Jangan tampilkan checklist/skor QC.

KELUARAN JSON VALID SAJA: {"title":"...","premise":"...","audiencePromise":"...","creativeDirection":{"primaryMood":"...","supportingMoods":["..."],"storytellingStyle":"...","emotionalJourney":[{"phaseId":"phase-1","emotion":"...","intensity":6,"performanceIntent":"...","visualIntent":"...","soundIntent":"..."}],"continuityNotes":["..."],"factualGuardrails":["..."]},"totalSeconds":${totalSeconds},"sections":[{"id":"phase-1","duration":15,"script":"narasi VO","narrative":"fungsi internal","transition":"transisi internal","subBeats":[{"label":"..."}]}],"warnings":["..."]}. creativeDirection wajib mengikuti fakta, konflik, dan emosi pada konteks ide; emotionalJourney harus tepat lima objek sesuai urutan fase. Intensitas 1–10 adalah intensitas emosional, bukan tingkat bahaya atau kepastian fakta. sections wajib tepat lima objek berurutan phase-1 sampai phase-5. Total durasi kelima segmen harus tepat ${totalSeconds} detik.`;
  } else if (mode === "revise-script") {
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
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: "Anda adalah Educational Storyteller & Motivational Narrator profesional. Ubah konsep rumit menjadi penjelasan ringan, visual, akurat, dan membuat penasaran untuk audiens Indonesia. Gunakan bahasa lisan conversational, analogi sehari-hari yang tidak menyesatkan, micro-hook, Aha Moment, pengolahan hambatan atau asumsi yang nyata, dan satu langkah praktis. Patuhi lima fungsi fase edukasi secara berurutan. Jangan menggurui, jangan mengarang fakta/studi/angka/kutipan, jangan menyederhanakan sampai salah, dan jangan mengulang kalimat. Untuk revisi, pertahankan fakta dan struktur yang sudah benar.\n\nATURAN PENULISAN & FORMATTING SKRIP UNTUK VOICE OVER:\n- Gunakan spoken Indonesian yang hangat dan natural; pilih diksi sehari-hari seperti kelihatan, bisa aja, ternyata, nggak, dan pas jika sesuai konteks.\n- Hindari diksi artikel formal seperti \"memenuhi ketentuan ini\", \"oleh karena itu\", \"tersebut\", dan \"merupakan\" jika ada padanan lisan yang akurat.\n- Usahakan maksimal 12–15 kata per kalimat. Pecah kalimat majemuk panjang tanpa menghilangkan hubungan logis atau fakta.\n- Jangan memakai ALL CAPS untuk kata biasa; pertahankan singkatan resmi seperti BPOM, AI, dan UMKM.\n- Jangan mengubah fakta, angka, satuan, urutan, atau tingkat kepastian. Penulisan angka untuk pelafalan akan ditangani di Fase 3.\n- Naskah utama harus tetap bersih untuk subtitle. Jangan menumpuk elipsis atau tanda seru di naskah utama; jeda dan penekanan khusus TTS ditambahkan pada field ttsText di Fase 3." },
        { role: "user", content: userPrompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: maxTokens,
      temperature: 0.68,
      top_p: 0.9,
    });

    let parsed: any;
    try {
      parsed = extractModelJson(result);
    } catch {
      const formatRecovery = await env.AI.run(MODEL, {
        chat_template_kwargs: { enable_thinking: false },
        messages: [
          { role: "system", content: "Tugas pemulihan format. Keluarkan tepat satu objek JSON lengkap dan valid, tanpa markdown, code fence, komentar, atau teks pengantar. Ikuti skema yang diminta pengguna. Pertahankan seluruh isi dan fakta; jangan menambah fakta." },
          { role: "user", content: userPrompt + "\n\nPEMULIHAN FORMAT: percobaan pertama tidak menghasilkan objek JSON yang dapat diparse. Jalankan ulang tugas yang sama dan prioritaskan sintaks JSON yang valid. Pastikan seluruh string di-escape dengan benar, seluruh kurung kurawal tertutup, dan keluaran dimulai dengan { serta berakhir dengan }. Jangan keluarkan teks lain." },
        ],
        max_tokens: maxTokens,
        temperature: 0,
        top_p: 0.1,
      });
      parsed = extractModelJson(formatRecovery);
    }
    const firstPassSections = getSections(parsed);
    const firstPassStructureValid = firstPassSections.length === 5 && firstPassSections.every((section) => section && typeof section === "object" && !Array.isArray(section));
    if (mode === "generate" && (!firstPassStructureValid || countWords(firstPassSections.map((section) => clean(section?.script, 12000)).join(" ")) < wordRange.min * 0.8 || countWords(firstPassSections.map((section) => clean(section?.script, 12000)).join(" ")) > wordRange.max * 1.25)) {
      const retryPrompt = userPrompt + "\n\nPERBAIKAN WAJIB: respons sebelumnya belum memenuhi struktur lima fase atau target panjang. Tulis ulang dari awal dengan tepat lima objek dalam array sections, id phase-1 sampai phase-5. Target total " + wordRange.min + "–" + wordRange.max + " kata. Kembangkan hanya dengan konteks dan fakta yang tersedia; jangan mengarang atau mengulang. Isi script tiap fase dengan narasi konkret, bukan outline. Keluarkan JSON saja.";
      result = await env.AI.run(MODEL, {
      chat_template_kwargs: { enable_thinking: false },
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
    let isAutoRewritten = false;
    if (mode === "generate" || mode === "revise-script") {
      let candidateSections = getSections(parsed);
      if (candidateSections.length === 5 && candidateSections.every((section) => section && typeof section.script === "string" && section.script.trim().length > 0)) {
        const initialIssues = narrativeQualityIssues(candidateSections, personaMode, savedStrategy);
        const rewriteTriggers = initialIssues.filter((warning) =>
          /pengulangan|mengulang gagasan|terlalu mirip|diksi formal|formal\/akademis|terlalu formal|bahasa formal/i.test(warning)
        );
        qualityWarnings = initialIssues;
        if (rewriteTriggers.length > 0) {
          const rewritePrompt = [
            "Kamu adalah Editor Naskah Voiceover (VO) profesional untuk media sosial berbahasa Indonesia.",
            "Perbaiki draf ini satu kali berdasarkan catatan evaluator. Ini adalah revisi penyuntingan, bukan penulisan ulang bebas.",
            "",
            "PERSONA DAN STRATEGI WAJIB DIPERTAHANKAN:",
            styleInstruction,
            "",
            "MASALAH YANG HARUS DIPERBAIKI:",
            ...rewriteTriggers.map((warning) => "- " + warning),
            "",
            "ATURAN KERAS REVISI:",
            "1. Hapus kalimat atau gagasan yang berulang antarbagian. Setiap paragraf harus membawa informasi atau perkembangan baru.",
            "2. Ubah diksi kaku/formal seperti 'dipresentasikan', 'dengan demikian', 'signifikan', 'alternatif', 'mempengaruhi', 'merupakan', dan 'dapat disimpulkan' menjadi bahasa lisan yang santai dan alami. Jangan mengganti istilah teknis jika penggantinya membuat fakta menjadi keliru.",
            "3. Dilarang menambah fakta, angka, kutipan, sebab-akibat, dampak, opini publik, contoh nyata, atau klaim apa pun di luar draf awal dan konteks sumber.",
            "4. Pertahankan inti fakta, ketidakpastian sumber, hook terpilih, persona, strategi, dan fungsi lima fase. Jangan mengubah persona atau strategi.",
            "5. Naskah boleh menjadi lebih pendek dan padat. Jangan mengejar durasi atau jumlah kata dengan mengulang gagasan. Lima objek fase tetap dipertahankan sebagai struktur internal; tiap fase harus tetap berisi teks yang bermakna.",
            "6. Jangan membuat CTA baru yang tidak realistis. Jangan mengubah gaya narasi menjadi generik.",
            "7. Keluarkan JSON valid saja dengan objek sections tepat lima bagian berurutan phase-1 sampai phase-5. Pertahankan field duration, script, narrative, transition, dan subBeats.",
            "",
            "DRAF AWAL:",
            JSON.stringify(candidateSections),
            "",
            "KONTEKS SUMBER/IDE (gunakan hanya untuk memeriksa kesetiaan fakta, bukan menambah fakta):",
            JSON.stringify(ideaContext),
          ].join("\n");
          try {
            const rewritten = await env.AI.run(MODEL, {
      chat_template_kwargs: { enable_thinking: false },
              messages: [
                { role: "system", content: "Anda editor naskah VO bahasa Indonesia yang ringkas, tajam, natural, anti-pengulangan, dan sangat setia pada fakta sumber. Pertahankan persona serta strategi narasi yang diberikan. Jangan menambah fakta. Keluarkan JSON valid saja." },
                { role: "user", content: rewritePrompt },
              ],
              response_format: { type: "json_object" },
              max_tokens: maxTokens,
              temperature: 0.3,
              top_p: 0.75,
            });
            const rewrittenParsed = extractModelJson(rewritten);
            const rewrittenSections = getSections(rewrittenParsed);
            const validRewrite = rewrittenSections.length === 5 &&
              rewrittenSections.every((section) => section && typeof section.script === "string");
            if (validRewrite) {
              candidateSections = rewrittenSections.map((section: any, index: number) => ({
                ...candidateSections[index],
                ...section,
                narrative: clean(section.narrative, 1600) || clean(candidateSections[index]?.narrative, 1600),
                transition: clean(section.transition, 1000) || clean(candidateSections[index]?.transition, 1000),
                subBeats: Array.isArray(section.subBeats) && section.subBeats.length ? section.subBeats : candidateSections[index]?.subBeats,
              }));
              parsed = { ...parsed, sections: candidateSections };
              isAutoRewritten = true;
              qualityWarnings = narrativeQualityIssues(candidateSections, personaMode, savedStrategy);
            } else {
              qualityWarnings = [...initialIssues, "Revisi otomatis tidak menghasilkan struktur lima fase yang valid; naskah awal dipertahankan."];
            }
          } catch {
            qualityWarnings = [...initialIssues, "Revisi otomatis gagal diproses; naskah awal dipertahankan."];
          }
        }
      } else {
        qualityWarnings = ["Pemeriksaan kualitas dilewati karena struktur lima fase dari model belum lengkap."];
      }
    }
    if (mode === "generate") {
      // Canonicalize supported model shapes (sections[], phases[], or keyed phase objects)
      // before validation so the final gate matches getSections() used by retry and QC.
      const generatedSections = getSections(parsed);
      if (generatedSections.length !== 5 || generatedSections.some((section) => !section || typeof section !== "object" || Array.isArray(section))) {
        throw new Error("Model belum mengembalikan lima fase yang lengkap. Silakan coba generate sekali lagi.");
      }
      parsed = { ...parsed, sections: generatedSections };
      const sections = normalizeSections(generatedSections, totalSeconds);
      return json({
        draft: {
          title: clean(parsed.title, 240) || ideaTitle,
          premise: clean(parsed.premise, 1200),
          audiencePromise: clean(parsed.audiencePromise, 800),
          creativeDirection: normalizeCreativeDirection(parsed.creativeDirection, ideaContext, narrativeStyle),
          sections, totalSeconds, narrativeStyle,
          wordCount: countWords(sections.map((section) => section.script).join(" ")),
          wordTarget: { min: wordRange.min, max: wordRange.max, target: wordRange.target },
          warnings: [...(Array.isArray(parsed.warnings) ? parsed.warnings.map((item: unknown) => clean(item, 500)).filter(Boolean).slice(0, 7) : []), ...(countWords(sections.map((section) => section.script).join(" ")) < wordRange.min * 0.9 ? ["Naskah lebih pendek dari target durasi; pertimbangkan memperluas konteks hanya jika sumber mendukung."] : countWords(sections.map((section) => section.script).join(" ")) > wordRange.max * 1.25 ? ["Naskah lebih panjang dari target durasi; pertimbangkan pemadatan tanpa menghapus lima fungsi cerita."] : []), ...qualityWarnings].slice(0, 8),
          isAutoRewritten,
        },
        model: MODEL,
      });
    }
    if (mode === "revise-script") {
      const rawSections = getSections(parsed);
      if (rawSections.length !== 5 || rawSections.some((section) => !section || typeof section !== "object")) throw new Error("Revisi AI belum mengembalikan lima bagian internal. Coba ulangi revisi.");
      const sections = normalizeSections(rawSections, totalSeconds);
      const script = sections.map((section) => section.script).join("\n\n");
      return json({ script, sections, totalSeconds, creativeDirection: normalizeCreativeDirection(parsed.creativeDirection || body.currentDraft?.creativeDirection, ideaContext, body.currentDraft?.narrativeStyle), warnings: qualityWarnings, isAutoRewritten, model: MODEL });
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
    return json({ section, model: MODEL });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "AI gagal menyusun naskah. Coba ulangi." }, 502);
  }
};
