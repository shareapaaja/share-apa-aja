import { PIXEL_VERSE_VISUAL_STYLE, createShotStyleLock } from "../../src/utils/visualStyleContract";
interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
}
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const CAMERA_MOVEMENTS = ["slow_zoom_in", "slow_zoom_out", "pan_left", "pan_right", "tilt_up", "static_dramatic"] as const;
const TRANSITIONS = ["hard_cut", "cross_dissolve", "whip_pan_left", "zoom_through", "fade_to_black"] as const;
type CameraMovement = typeof CAMERA_MOVEMENTS[number];
type TransitionType = typeof TRANSITIONS[number];
type AudioScene = { sceneId: number; displayText: string; audioDurationSec: number; emotion?: string; role?: string; deliveryStyle?: string; voiceDirection?: string; narrativeRole?: string };
type MoodBoard = { aspectRatio: "9:16"; colorPalette: string; lightingStyle: string; visualConsistencyRule: string; categoryDirection: string; narrativeStyleDirection: string };
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max = 500): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function round2(value: number): number { return Math.round((value + Number.EPSILON) * 100) / 100; }
function parseModelObject(raw: string): any {
  try { return JSON.parse(raw); } catch {}
  const start = raw.indexOf("{");
  if (start < 0) throw new Error("JSON dari Gemma tidak ditemukan.");
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) { if (escaped) escaped = false; else if (ch === "\\") escaped = true; else if (ch === '"') inString = false; continue; }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") { depth--; if (depth === 0) return JSON.parse(raw.slice(start, i + 1)); }
  }
  throw new Error("JSON dari Gemma tidak lengkap atau terpotong.");
}
function normalizeCategory(category: string): string {
  const value = category.toLowerCase();
  if (/alam|nature/.test(value)) return "alam";
  if (/perjalanan|travel/.test(value)) return "perjalanan";
  if (/kesehatan|kebugaran|health/.test(value)) return "kesehatan";
  if (/konten buatan ai|\bai\b|teknologi/.test(value)) return "ai";
  if (/fesyen|kecantikan|fashion|beauty/.test(value)) return "fesyen";
  if (/makanan|minuman|food/.test(value)) return "makanan";
  if (/gaya hidup|lifestyle/.test(value)) return "gaya hidup";
  if (/seni kreatif|creative art|seni/.test(value)) return "seni kreatif";
  if (/tarian|dance/.test(value)) return "tarian";
  if (/olahraga|sport/.test(value)) return "olahraga";
  if (/hewan|peliharaan|pet/.test(value)) return "hewan";
  if (/humor|comedy/.test(value)) return "humor";
  return "umum";
}
function buildMoodBoard(category: string, narrativeStyle: string, script: string): MoodBoard {
  const group = normalizeCategory(category);
  let colorPalette = "Animation-Ready Cinematic 2D palette: vibrant magenta pink and deep purple as the dominant identity, selective electric violet and warm highlight accents; preserve accurate natural subject colors where factual readability requires them";
  let lightingStyle = "Clean layered 2D cel-shading, consistent outlines, cinematic motivated highlights, deep purple shadows and subtle comic texture accents";
  let categoryDirection = "Educational comic illustration with concrete, readable subjects and believable environments; use accurate visual anatomy, objects, and processes when the topic requires them";
  if (group === "alam" || group === "perjalanan") {
    colorPalette = "Warm earthy tones, golden amber sunlight, natural greens and atmospheric sky blues";
    lightingStyle = "Golden-hour natural sunlight, soft atmospheric depth, realistic landscape exposure";
    categoryDirection = "Wide scenic landscapes, authentic locations, natural environmental details";
  } else if (group === "kesehatan" || group === "ai") {
    colorPalette = "Clean cool blues, crisp whites, graphite neutrals, restrained cyan highlights";
    lightingStyle = "Clean studio lighting, precise high-contrast highlights, controlled macro illumination";
    categoryDirection = "For AI, technology, and work stories: concrete human environments such as offices, homes, streets, factories, service counters, and real workstations; show the people, tools, and physical consequences involved. Use macro technology details only when the narration specifically calls for them.";
  } else if (group === "fesyen" || group === "makanan" || group === "gaya hidup") {
    colorPalette = "Vibrant warm colors, soft creams, natural skin tones, rich but restrained accents";
    lightingStyle = "Soft editorial daylight, gentle directional highlights, aesthetic depth of field";
    categoryDirection = "Polished editorial realism, tactile materials, appetizing or lifestyle detail";
  } else if (group === "seni kreatif" || group === "tarian") {
    colorPalette = "Rich artistic shadows, deep jewel tones, selective warm highlights";
    lightingStyle = "Dramatic chiaroscuro, expressive spotlighting, sculpted artistic shadows";
    categoryDirection = "Expressive physical movement, crafted artistic environments, intentional motion blur";
  } else if (group === "olahraga") {
    colorPalette = "Energetic high-contrast colors, deep neutrals, vivid subject accents";
    lightingStyle = "Dynamic stadium or natural directional light, crisp action highlights";
    categoryDirection = "Athletic motion, decisive body language, realistic sports environments";
  } else if (group === "hewan" || group === "humor") {
    colorPalette = "Friendly natural colors, warm highlights, clear subject separation";
    lightingStyle = "Bright natural or soft studio lighting, expressive readable faces";
    categoryDirection = "Playful but believable physical situations, expressive subjects, clear visual storytelling";
  }
  const style = narrativeStyle.toLowerCase();
  const story = script.toLowerCase();
  const threatPattern = /bocor|kebocoran|janggal|serangan|gagal|ancaman|retas|diretas|dicuri|bahaya|terancam|krisis|ledak|meledak|penipuan|korupsi|kejahatan|kecelakaan|kematian|darurat|breach|leak|attack|failed|threat|hacked|stolen|exposed|fraud|crime|accident|death|emergency/;
  const positivePattern = /berhasil|pulih|sembuh|menang|harapan|terobosan|kemajuan|kesempatan|inspirasi|bahagia|sukses|membangun|menyelamatkan|breakthrough|recovery|healing|victory|hope|progress|opportunity|inspiring|happy|success|rescue/;
  const mysteryPattern = /misteri|misterius|rahasia|teka-teki|jejak|tersembunyi|janggal|aneh|investigasi|mencari tahu|membongkar|mystery|mysterious|secret|hidden|clue|investigat|uncover/;
  const hasThreat = threatPattern.test(story);
  const hasPositive = positivePattern.test(story);
  const hasMystery = mysteryPattern.test(story) || /detective|mystery/.test(style);
  let emotionalDirection = "Balanced narrative: retain the category identity and use natural, story-motivated contrast.";
  if (hasThreat && hasPositive) emotionalDirection = "Tension-to-hope arc: establish a dark, high-contrast threat palette with restrained red/amber warning accents, then allow warmer hopeful highlights only where the script turns toward resolution.";
  else if (hasThreat) emotionalDirection = "Threat/investigation: graphite and deep category-compatible shadows with restrained crimson red and amber warning accents; dramatic motivated side-light, controlled highlights, never sterile calm blue.";
  else if (hasMystery) emotionalDirection = "Mystery/investigation: deep indigo or graphite shadows, selective amber clue highlights, controlled pools of light, gradual visual revelation.";
  else if (hasPositive) emotionalDirection = "Positive/progress: warmer natural highlights, optimistic golden or fresh category-compatible accents, open light and clear subject separation; avoid ominous warning colors.";
  if (hasThreat && !hasPositive) {
    colorPalette = "Graphite and deep category-compatible base tones, restrained crimson red and amber warning accents, natural subject tones; preserve the category's recognizable material/color identity without calm sterile blue dominance";
    lightingStyle = "Dramatic investigative chiaroscuro, deep motivated shadows, controlled red/amber warning highlights on story-relevant subjects, high contrast with readable natural skin and object detail";
  } else if (hasThreat && hasPositive) {
    colorPalette = "Deep graphite and category base tones with restrained crimson/amber threat accents, gradually transitioning to warm hopeful highlights in resolution scenes";
    lightingStyle = "Cinematic contrast that begins with dramatic shadow and selective red/amber warning light, then opens into warmer motivated key light as the story resolves";
  } else if (hasMystery) {
    colorPalette = "Deep indigo and graphite shadows, restrained amber clue highlights, category-specific natural colors preserved";
    lightingStyle = "Controlled investigative lighting, selective pools of light, gradual reveal, soft but deliberate shadow contrast";
  } else if (hasPositive) {
    colorPalette = "Warm optimistic highlights with category-specific natural base colors, fresh restrained accents and realistic skin/object tones";
    lightingStyle = "Open, inviting motivated light, warm natural highlights, clean subject separation and gentle cinematic contrast";
  }
  let narrativeStyleDirection = "Use a clear, emotionally appropriate visual tone without exaggerating facts.";
  if (/detective|mystery/.test(style)) narrativeStyleDirection = "Investigative mystery: reveal concrete clues progressively, use controlled shadows and visual curiosity without hiding safety-critical facts.";
  else if (/object pov/.test(style)) narrativeStyleDirection = "Object POV: show the subject's perspective through concrete camera placement; any anthropomorphic treatment must be visually intentional and not misrepresent facts.";
  else if (/contrarian/.test(style)) narrativeStyleDirection = "Contrarian: use a clear visual contrast between expectation and evidence, without inventing a false claim.";
  else if (/raw slice/.test(style)) narrativeStyleDirection = "Raw slice-of-life: candid everyday framing, natural imperfections, observational realism, no melodramatic spectacle.";
  narrativeStyleDirection += " Project-wide emotional color direction: " + emotionalDirection;
  // The selected global preset owns the palette and rendering language; category/emotion may influence subject matter and lighting accents, not replace the style.
  colorPalette = "Dominant vibrant magenta pink and deep purple, electric violet shadows, selective warm amber highlights, thick black ink contrast; retain accurate natural/scientific subject colors only where essential for factual clarity.";
  lightingStyle = "Crisp cel-shaded comic lighting, prominent Ben-Day halftone dot shadows, dramatic magenta/violet highlights, subtle glossy cartoon accents, consistent retro pixel-comic texture.";
  return {
    aspectRatio: "9:16",
    colorPalette,
    lightingStyle,
    visualConsistencyRule: "GLOBAL VISUAL STYLE LOCK — ANIMATION-READY CINEMATIC 2D: 2D clean animation-ready 2D character illustration, consistent medium-weight outlines, clean layered cel-shading, vibrant magenta pink and deep purple identity, subtle comic halftone accents, clear anatomy and readable silhouettes; use close-up or cross-section framing only when the narrated detail genuinely requires it, cinematic 2D animation design with grouped hair shapes, symmetrical readable eyes, clearly separated limbs and joints. Keep the same outline weight, cel-shading treatment, palette and character construction across every scene and shot. Never switch to photorealism, 3D render, watercolor, or clean corporate vector art. Keep subject anatomy, scientific diagrams, labels-free visual evidence, and physical cause-and-effect accurate to the narration. Vertical 9:16, no text, no logos, no watermark; consistent character identity, wardrobe, props, and environments across shots.",
    categoryDirection,
    narrativeStyleDirection
  };
}
function shotCount(duration: number): number { return duration <= 5.5 ? 1 : duration <= 10 ? 2 : 3; }
function shotDurations(total: number, count: number): number[] {
  const cents = Math.max(count, Math.round(total * 100));
  const base = Math.floor(cents / count);
  const values = Array.from({ length: count }, (_, i) => i === count - 1 ? cents - base * (count - 1) : base);
  return values.map(value => round2(value / 100));
}
function isUnsupportedFaceCloseup(composition: string, imagePrompt: string, narrationBeat: string): boolean {
  const framing = (composition + " " + imagePrompt).toLowerCase();
  // Only reject an explicitly face-focused close-up. A person/worker appearing
  // in a contextual, action, hand, or object shot is not a face close-up.
  const explicitFaceCloseup = /(?:extreme\s+)?close[ -]?up\s+(?:of\s+)?(?:the\s+)?(?:face|eyes?|portrait)|(?:face|eyes?)\s+(?:fills?\s+the\s+frame|in\s+extreme\s+close[ -]?up)|tight\s+portrait|macro\s+(?:shot\s+)?of\s+(?:an?\s+)?eye/.test(framing);
  const narrationNeedsFace = /mata|wajah|ekspresi|menatap|tatapan|menangis|air mata|tersenyum|senyum|muka|eyes|face|expression|stare|gaze|cry|tears|smile/i.test(narrationBeat);
  return explicitFaceCloseup && !narrationNeedsFace;
}
function framingClass(composition: string, imagePrompt: string): string {
  const value = (composition + " " + imagePrompt).toLowerCase();
  if (/establishing|extreme wide|wide shot|long shot|full environment|bird.s.eye/.test(value)) return "wide";
  if (/medium shot|medium-wide|over-the-shoulder|two-shot/.test(value)) return "medium";
  if (/insert shot|object detail|detail shot|macro|close[ -]?up|tight shot/.test(value)) return "detail";
  if (/action shot|dynamic action|tracking shot|full-body/.test(value)) return "action";
  return "context";
}
function fallbackMovement(index: number): CameraMovement { return CAMERA_MOVEMENTS[index % CAMERA_MOVEMENTS.length]; }
function normalizeMovement(value: unknown, index: number, previous?: string): CameraMovement {
  const requested = clean(value, 40) as CameraMovement;
  if ((CAMERA_MOVEMENTS as readonly string[]).includes(requested) && requested !== previous) return requested;
  return CAMERA_MOVEMENTS.find(item => item !== previous) || fallbackMovement(index);
}
function transitionForNext(next?: AudioScene, isLast = false): { type: TransitionType; durationSec: number } {
  if (isLast || !next) return { type: "fade_to_black", durationSec: 0.5 };
  const emotion = clean(next.emotion, 120).toLowerCase();
  if (/surpris|urgent|shock|tense|emphatic/.test(emotion)) return { type: "hard_cut", durationSec: 0.35 };
  if (/mystery|misteri|curious|curiosity|suspense|investigat/.test(emotion)) return { type: "zoom_through", durationSec: 0.35 };
  if (/excited|energetic|playful|passionate|enthusiastic/.test(emotion)) return { type: "whip_pan_left", durationSec: 0.35 };
  return { type: "cross_dissolve", durationSec: 0.35 };
}
function validAudioScenes(value: unknown): AudioScene[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 200) throw new Error("Daftar scene audio tidak valid.");
  const scenes = value.map((item: any, index: number) => ({
    sceneId: Number(item?.sceneId),
    displayText: typeof item?.displayText === "string" ? item.displayText : "",
    audioDurationSec: Number(item?.audioDurationSec),
    emotion: clean(item?.emotion, 120),
    role: clean(item?.role, 60),
    deliveryStyle: clean(item?.deliveryStyle, 120),
    voiceDirection: clean(item?.voiceDirection, 500),
    narrativeRole: clean(item?.narrativeRole, 120)
  }));
  if (scenes.some((scene, index) => !Number.isInteger(scene.sceneId) || scene.sceneId !== index + 1 || !scene.displayText.trim() || !Number.isFinite(scene.audioDurationSec) || scene.audioDurationSec <= 0 || scene.audioDurationSec > 180)) {
    throw new Error("Setiap scene wajib memiliki nomor berurutan, naskah, dan durasi audio aktual yang valid.");
  }
  return scenes;
}
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
  let body: any;
  try { body = await request.json(); } catch { return json({ error: "JSON permintaan tidak valid." }, 400); }
  const operation = clean(body?.operation, 40);
  const projectId = clean(body?.projectId, 100);
  const category = clean(body?.category, 100);
  const narrativeStyle = clean(body?.narrativeStyle, 100) || "Natural";
  const ideaTitle = clean(body?.ideaTitle, 250);
  const creativeDirection = body?.creativeDirection && typeof body.creativeDirection === "object" ? body.creativeDirection : null;
  if (!projectId || !category) return json({ error: "Project ID dan kategori wajib tersedia." }, 400);
  let audioScenes: AudioScene[];
  try { audioScenes = validAudioScenes(body?.audioScenes); } catch (error) { return json({ error: error instanceof Error ? error.message : "Data audio tidak valid." }, 422); }
  const script = typeof body?.script === "string" ? body.script : "";
  if (!script.trim() || script.length > 22000 || audioScenes.map(scene => scene.displayText).join("") !== script) {
    return json({ error: "Pemeriksaan integritas gagal: seluruh naskah scene harus sama persis dan berurutan dengan naskah final Fase 2." }, 422);
  }
  const visualMoodBoard = buildMoodBoard(category, narrativeStyle, script);
  if (operation === "prepare") {
    return json({
      projectId,
      category,
      narrativeStyle,
      ideaTitle,
      visualMoodBoard,
      visualStyle: PIXEL_VERSE_VISUAL_STYLE,
      creativeDirection,
      scenes: audioScenes.map(scene => ({ sceneId: scene.sceneId, displayText: scene.displayText, totalSceneDurationSec: round2(scene.audioDurationSec), emotion: scene.emotion, role: scene.role, status: "pending" })),
      integrityVerified: true,
      model: "moodboard-deterministic"
    });
  }
  if (operation !== "generate-scene") return json({ error: "Operasi tidak dikenal." }, 400);
  if (!env.AI) return json({ error: "Workers AI belum tersedia pada Preview." }, 503);
  const sceneId = Number(body?.sceneId);
  const index = audioScenes.findIndex(scene => scene.sceneId === sceneId);
  if (index < 0) return json({ error: "Scene yang diminta tidak ditemukan pada timeline audio." }, 404);
  const target = audioScenes[index];
  const requestedMoodBoard = body?.visualMoodBoard;
  if (requestedMoodBoard && JSON.stringify(requestedMoodBoard) !== JSON.stringify(visualMoodBoard)) {
    return json({ error: "MoodBoard tidak cocok dengan profil proyek. Muat ulang persiapan visual agar konsistensi terjaga." }, 409);
  }
  const count = shotCount(target.audioDurationSec);
  const durations = shotDurations(target.audioDurationSec, count);
  const nextScene = audioScenes[index + 1];
  const transitionToNext = transitionForNext(nextScene, index === audioScenes.length - 1);
  const sentenceBeats = target.displayText.match(/[^.!?]+[.!?]+|[^.!?]+$/g)?.map((part: string) => part.trim()).filter(Boolean) || [target.displayText.trim()];
  const shotNarrativeBeats = durations.map((_, shotIndex) => ({
    shotId: String(target.sceneId) + String.fromCharCode(65 + shotIndex),
    narrationBeat: sentenceBeats[Math.min(sentenceBeats.length - 1, Math.floor(shotIndex * sentenceBeats.length / count))],
    beatIndex: Math.min(sentenceBeats.length - 1, Math.floor(shotIndex * sentenceBeats.length / count)) + 1
  }));
  const hasThreatCue = /bocor|kebocoran|janggal|serangan|gagal|ancaman|retas|diretas|dicuri|bahaya|terancam|krisis|ledak|meledak|breach|leak|attack|failed|threat|hacked|stolen|exposed/i.test(target.displayText);
  const systemPrompt = `Kamu adalah Art Director & Cinematographer untuk Share Apa Aja Studio, format video vertikal 9:16. Buat blueprint visual HANYA untuk scene yang diminta, tetapi pahami keseluruhan cerita dari daftar scene sebagai konteks kesinambungan.
KATEGORI: ${category}
NARRATIVE STYLE: ${narrativeStyle}
JUDUL: ${ideaTitle}
VISUAL MOODBOARD PROYEK (WAJIB DIPATUHI): ${JSON.stringify(visualMoodBoard)}
GLOBAL VISUAL STYLE LOCK (WAJIB, IDENTIK PADA SEMUA SHOT): ${JSON.stringify(PIXEL_VERSE_VISUAL_STYLE)}. Terapkan identitas Pixel-Verse Hybrid ini secara konsisten pada setiap imagePrompt dan videoPrompt; jangan mengubah preset, linework, halftone, cel-shading, tekstur, atau palet. Override danger/factual-explainer hanya boleh memakai aturan narrativeOverrides di kontrak gaya.
CREATIVE DIRECTION FASE 2: ${JSON.stringify(creativeDirection || {})}
ARAHAN PERFORMA VO FASE 3: ${JSON.stringify({ emotion: target.emotion, role: target.role, deliveryStyle: target.deliveryStyle, voiceDirection: target.voiceDirection, narrativeRole: target.narrativeRole })}
Pastikan aksi visual benar-benar dapat dibaca dan memberi detail konkret yang bisa diterjemahkan menjadi foley/ambience, bukan hanya gambar dekoratif. Jangan menambahkan aksi yang tidak didukung narasi.
ATURAN PACING WAJIB: durasi scene ${target.audioDurationSec} detik berarti tepat ${count} shot. Durasi shot yang harus dipakai berurutan adalah ${JSON.stringify(durations)} detik. Jangan menghitung ulang, mengubah, atau menambah shot.
PEMETAAN NARASI KE SHOT: gunakan pembagian berikut sebagai dasar cerita setiap shot: ${JSON.stringify(shotNarrativeBeats)}. Jika ada dua kalimat dan dua shot, shot pertama harus memvisualkan kalimat pertama dan shot kedua harus memvisualkan kalimat kedua. Jangan mengulang satu ide visual yang sama untuk mengisi dua shot. Jika jumlah kalimat dan shot berbeda, pecah perkembangan sebab-akibat secara logis tanpa mengubah makna.
ATURAN ANTI-KLISÉ VISUAL (WAJIB, TIDAK BOLEH DILANGGAR):
1. DILARANG menjadikan server rack kosong, deretan lampu indikator mesin, waveform audio, monitor berisi kode generik, atau aliran partikel/data abstrak sebagai fokus utama untuk topik teknologi/siber. Jangan gunakan visual stok teknologi yang bisa dipakai untuk cerita apa pun.
2. STORY-CENTRIC, BUKAN FACE-CENTRIC: setiap shot wajib memiliki fokus konkret yang berasal dari makna kalimat: lingkungan/lokasi, interaksi manusia, aksi fisik, objek penting, atau detail teknologi yang benar-benar relevan. Manusia boleh tampil sebagai bagian dari adegan, tetapi jangan otomatis menjadikan wajah sebagai subjek utama. Jangan memaksakan ekspresi wajah jika narasi tidak membahas emosi atau reaksi seseorang.
3. VISUAL CONTEXT FIRST: gambarkan tempat, pihak, dan objek spesifik yang disebut atau jelas tersirat dalam narasi. Jangan berhenti pada label abstrak seperti "technology", "data system", atau "digital network". Contoh: bila narasi menyebut bea cukai/imigrasi Korea Selatan dan turis, gunakan reenactment sinematik konter imigrasi bandara Korea Selatan, petugas, antrean turis, paspor dan koper. Bila menyebut data turis bocor, visualkan dokumen perjalanan atau identitas turis yang terekspos/terancam melalui metafora visual yang konkret dan mudah dipahami.
4. COLOR TENSION: jika narasi mengandung sinyal bahaya/negatif (bocor, janggal, serangan, gagal, ancaman, diretas, dicuri, krisis, dan padanannya), wajib gunakan kontras dramatis: bayangan gelap, sorotan merah/amber, ekspresi/gestur tegang, dan titik fokus visual yang terasa genting. Jangan memakai dominasi biru lembut/steril yang memberi kesan sistem berjalan normal. MoodBoard adalah dasar konsistensi, tetapi aturan tension ini mengalahkan palet yang terlalu tenang pada shot berbahaya.
5. HOOK YANG TERBACA: dalam satu detik pertama, penonton harus dapat mengenali subjek dan masalah dari bentuk, gestur, lokasi, atau objek utama—tanpa perlu membaca teks di layar.
6. KOMPOSISI WAJIB BERVARIASI: pilih framing yang paling menjelaskan beat narasi, bukan framing paling dramatis. Gunakan establishing/wide shot untuk memperkenalkan tempat dan skala, medium shot untuk interaksi manusia, action shot untuk proses/konflik, object/detail insert untuk benda penting, dan close-up hanya untuk detail yang memang menjadi inti kalimat. Jangan menjadikan extreme close-up wajah atau mata sebagai pola default.
7. LARANGAN CLOSE-UP WAJAH TANPA ALASAN: jangan gunakan close-up wajah/mata hanya untuk menggambarkan rasa penasaran, misteri, atau emosi secara generik. Close-up wajah hanya boleh jika naskah secara eksplisit membutuhkan ekspresi, tatapan, air mata, atau detail wajah. Jika tidak, tampilkan konteks tempat, tindakan, objek, dan hubungan sebab-akibat.
8. DIVERSITAS ANTAR-SHOT DAN ANTAR-SCENE: baca seluruh cerita dan hindari komposisi yang sama pada shot/scene berdekatan. Jangan mengulang shot mata/wajah pekerja generik. Variasikan jarak kamera, sudut, subjek, dan lokasi secara logis sambil menjaga kontinuitas karakter dan style lock.
9. RELEVANSI VISUAL: sebelum mengeluarkan JSON, periksa setiap composition dan imagePrompt. Keduanya harus menggambarkan makna spesifik narrationBeat; jika hanya menggambarkan ekspresi generik, wajah close-up, atau visual dekoratif yang tidak menjelaskan kalimat, ganti dengan adegan konkret yang lebih relevan.
KOREOGRAFI KAMERA: cameraMovement hanya boleh salah satu: slow_zoom_in, slow_zoom_out, pan_left, pan_right, tilt_up, static_dramatic. Jangan gunakan gerakan kamera yang sama pada dua shot berurutan dalam scene ini.
TRANSISI: pilih transisi yang cocok untuk emosi scene berikutnya. Pilihan: hard_cut, cross_dissolve, whip_pan_left, zoom_through. Scene terakhir harus fade_to_black. Backend akan memvalidasi transisi dan durasinya.
IMAGE PROMPT: tulis dalam bahasa Inggris, konkret, detail, sinematik, menggambarkan subjek fisik utama, tindakan/gestur, ekspresi, lokasi yang spesifik, komposisi, angle, cahaya dan mood. Setiap imagePrompt WAJIB memuat frasa "vertical 9:16, no text, no watermark". Hindari metafora abstrak, tulisan terbaca, logo instansi, dan klaim bahwa gambar adalah dokumentasi asli. Jika memakai lokasi nyata atau institusi, buat sebagai cinematic illustrative reenactment, bukan klaim foto kejadian asli.
VIDEO PROMPT: tulis dalam bahasa Inggris; jelaskan aksi fisik yang terlihat, pergerakan kamera sesuai cameraMovement, gerak lingkungan, dan kontinuitas. Tampilkan hubungan sebab-akibat/emosi yang sama dengan imagePrompt. Tidak boleh mengubah fakta atau identitas subjek.
NEGATIVE PROMPT: tulis dalam bahasa Inggris; selain text, watermark, logo, anatomi cacat, objek duplikat, wajah berubah, flicker, morphing, dan artefak, masukkan juga klise yang tidak relevan seperti empty server racks, generic audio waveform, abstract data streams jika tidak disebut secara spesifik oleh narasi.
FAKTA & KONTINUITAS: jangan menambah klaim visual yang tidak didukung naskah. Jangan membuat lambang, logo, seragam resmi, tata letak atau detail fasilitas yang diklaim akurat jika tidak ada sumbernya. Untuk sains/kesehatan gunakan visualisasi ilustratif yang masuk akal, bukan seolah rekaman klinis nyata. Pertahankan karakter, pakaian, objek, lokasi, waktu, dan palet antarshot.
KELUARKAN HANYA JSON valid dengan bentuk {"shots":[{"composition":"...","lighting":"...","cameraMovement":"...","imagePrompt":"...","videoPrompt":"...","negativePrompt":"...","phase5Guidance":{"soundEvents":[{"event":"keyboard_typing","role":"foley","priority":"high","intensity":"medium","character":"close, realistic","timingHint":"during visible typing"}],"soundAtmosphere":"...","musicDirection":"...","vfxDirection":"...","avoidSounds":["..."]}}]}. phase5Guidance adalah petunjuk untuk Phase 5, bukan perintah mutlak. SoundEvents harus berasal dari objek/aksi yang benar-benar tampak atau dinyatakan dalam narasi. Jangan sertakan shotId atau durationSec; backend akan menambahkannya. Jumlah elemen shots harus tepat ${count}. Jangan menulis prosa di luar JSON.`;
  const userPrompt = {
    requestedScene: { sceneId: target.sceneId, displayText: target.displayText, totalSceneDurationSec: round2(target.audioDurationSec), emotion: target.emotion, role: target.role, deliveryStyle: target.deliveryStyle, voiceDirection: target.voiceDirection, narrativeRole: target.narrativeRole },
    creativeDirection,
    shotNarrativeBeats,
    visualThreatLevel: hasThreatCue ? "high: dramatic dark shadows with red/amber warning accents required" : "narrative-appropriate, not automatically cyber-blue",
    wholeStoryContext: audioScenes.map(scene => ({ sceneId: scene.sceneId, displayText: scene.displayText, totalSceneDurationSec: round2(scene.audioDurationSec), emotion: scene.emotion, role: scene.role, deliveryStyle: scene.deliveryStyle, voiceDirection: scene.voiceDirection })),
    nextSceneContext: nextScene ? { sceneId: nextScene.sceneId, displayText: nextScene.displayText, emotion: nextScene.emotion } : null,
    requiredShotDurations: durations
  };
  try {
    const result = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: JSON.stringify(userPrompt) }
      ],
      max_tokens: 4500,
      temperature: 0.2,
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false }
    });
    const raw = typeof result?.response === "string" ? result.response : typeof result?.choices?.[0]?.message?.content === "string" ? result.choices[0].message.content : "";
    const parsed = parseModelObject(raw);
    if (!Array.isArray(parsed?.shots) || parsed.shots.length !== count) {
      return json({ error: "Gemma mengembalikan jumlah shot yang tidak sesuai aturan durasi. Scene belum disimpan; silakan generate ulang.", expectedShotCount: count }, 502);
    }
    const shots = parsed.shots.map((shot: any, shotIndex: number) => {
      const cameraMovement = normalizeMovement(shot?.cameraMovement, shotIndex, shotIndex ? clean(parsed.shots[shotIndex - 1]?.cameraMovement, 40) : undefined);
      const composition = clean(shot?.composition, 1400);
      const lighting = clean(shot?.lighting, 500);
      const imagePrompt = clean(shot?.imagePrompt, 5000);
      const videoPrompt = clean(shot?.videoPrompt, 5000);
      const negativePrompt = clean(shot?.negativePrompt, 1600);
      const guidanceRaw = shot?.phase5Guidance && typeof shot.phase5Guidance === "object" ? shot.phase5Guidance : {};
      const soundEvents = (Array.isArray(guidanceRaw.soundEvents) ? guidanceRaw.soundEvents : []).slice(0, 8).flatMap((event: any) => {
        const name = clean(event?.event, 80);
        if (!name) return [];
        return [{ event: name, role: clean(event?.role, 40) || "foley", priority: clean(event?.priority, 20) || "medium", intensity: clean(event?.intensity, 20) || "subtle", character: clean(event?.character, 160), timingHint: clean(event?.timingHint, 160) }];
      });
      const phase5Guidance = {
        soundEvents,
        soundAtmosphere: clean(guidanceRaw.soundAtmosphere, 300),
        musicDirection: clean(guidanceRaw.musicDirection, 300),
        vfxDirection: clean(guidanceRaw.vfxDirection, 300),
        avoidSounds: (Array.isArray(guidanceRaw.avoidSounds) ? guidanceRaw.avoidSounds : []).slice(0, 6).map((item: unknown) => clean(item, 120)).filter(Boolean)
      };
      if (!composition || !lighting || !imagePrompt || !videoPrompt || !negativePrompt) throw new Error("Salah satu shot tidak memiliki composition, lighting, imagePrompt, videoPrompt, atau negativePrompt lengkap.");
      if (isUnsupportedFaceCloseup(composition, imagePrompt, shotNarrativeBeats[shotIndex]?.narrationBeat || target.displayText)) {
        throw new Error("Validasi komposisi gagal: close-up wajah/mata tidak didukung oleh isi narasi. Gunakan adegan kontekstual, aksi, medium shot, wide shot, atau detail objek yang relevan; lalu generate ulang.");
      }
      const prompt = imagePrompt.toLowerCase();
      if (!prompt.includes("vertical 9:16") || !prompt.includes("no text") || !prompt.includes("no watermark")) throw new Error("Image prompt belum memuat instruksi wajib vertical 9:16, no text, no watermark.");
      return {
        shotId: String(target.sceneId) + String.fromCharCode(65 + shotIndex),
        durationSec: durations[shotIndex],
        cameraMovement,
        composition,
        lighting,
        imagePrompt,
        videoPrompt,
        negativePrompt,
        narrationBeat: shotNarrativeBeats[shotIndex]?.narrationBeat || target.displayText,
        beatIndex: shotNarrativeBeats[shotIndex]?.beatIndex || shotIndex + 1,
        styleLock: createShotStyleLock(),
        phase5Guidance
      };
    });
    if (shots.length > 1) {
      const framingTypes = new Set(shots.map((shot: any) => framingClass(shot.composition, shot.imagePrompt)));
      if (framingTypes.size < 2) {
        throw new Error("Validasi variasi visual gagal: shot dalam scene ini memakai framing yang terlalu seragam. Variasikan wide/establishing, medium, action, dan detail objek sesuai beat narasi.");
      }
    }
    const sumCents = shots.reduce((sum: number, shot: any) => sum + Math.round(shot.durationSec * 100), 0);
    if (sumCents !== Math.round(target.audioDurationSec * 100)) throw new Error("Validasi durasi shot gagal: jumlah durasi tidak sama dengan audio scene.");
    return json({
      projectId,
      visualMoodBoard,
      visualStyle: PIXEL_VERSE_VISUAL_STYLE,
      scenes: [{
        sceneId: target.sceneId,
        displayText: target.displayText,
        totalSceneDurationSec: round2(target.audioDurationSec),
        transitionToNext,
        shots
      }],
      integrityVerified: true,
      model: MODEL,
      generationMode: "one-scene-per-request"
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Visual Director gagal menghasilkan blueprint JSON yang valid." }, 502);
  }
};
