import {
  BGM_CATALOG,
  SFX_CATALOG,
  VFX_CATALOG,
  buildHybridBlueprintFromGemma,
  type Phase4ShotTiming
} from "../_shared/soundBlueprintMapper";

interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
}

const MODEL = "@cf/google/gemma-4-26b-a4b-it";

type WordTiming = { word: string; startSec: number; endSec: number };

type Scene = {
  sceneId: number;
  displayText: string;
  audioDurationSec: number;
  emotion?: string;
  deliveryStyle?: string;
  voiceDirection?: string;
  narrativeRole?: string;
  wordTimings?: WordTiming[];
};

type ShotInput = {
  shotId: string;
  sceneId: number;
  durationSec: number;
  composition?: string;
  lighting?: string;
  cameraMovement?: string;
  imagePrompt?: string;
  videoPrompt?: string;
  negativePrompt?: string;
  phase5Guidance?: { soundEvents?: Array<{ event: string; role?: string; priority?: string; intensity?: string; character?: string; timingHint?: string }>; soundAtmosphere?: string; musicDirection?: string; vfxDirection?: string; avoidSounds?: string[] };
};

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}

function finite(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function round3(value: number): number {
  return Number(value.toFixed(3));
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string"
    ? value.trim().replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, max)
    : "";
}

function parseObject(raw: string): Record<string, any> {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch {}
  const start = raw.indexOf("{");
  if (start < 0) throw new Error("Gemma tidak mengembalikan objek JSON.");
  let depth = 0;
  let quoted = false;
  let escaped = false;
  for (let i = start; i < raw.length; i++) {
    const char = raw[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) {
        const parsed = JSON.parse(raw.slice(start, i + 1));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("Respons Gemma bukan objek JSON.");
        }
        return parsed;
      }
    }
  }
  throw new Error("JSON Fase 5 terpotong atau tidak valid.");
}

function extractModelText(result: any): string {
  const candidates = [
    result?.response,
    result?.output_text,
    result?.generated_text,
    result?.choices?.[0]?.text,
    result?.choices?.[0]?.message?.content,
    result?.choices?.[0]?.delta?.content,
    result?.result?.response,
    result?.result?.output_text,
    result?.result?.generated_text,
    result?.result?.choices?.[0]?.text,
    result?.result?.choices?.[0]?.message?.content,
    result?.result?.choices?.[0]?.delta?.content,
    result?.content
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    if (Array.isArray(candidate)) {
      const text = candidate.map((part: any) =>
        typeof part === "string" ? part :
        typeof part?.text === "string" ? part.text :
        typeof part?.content === "string" ? part.content : ""
      ).filter(Boolean).join("\n").trim();
      if (text) return text;
    }
    if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
      if (typeof candidate.text === "string" && candidate.text.trim()) return candidate.text.trim();
      if (typeof candidate.content === "string" && candidate.content.trim()) return candidate.content.trim();
      if (Array.isArray(candidate.content)) {
        const text = candidate.content.map((part: any) =>
          typeof part === "string" ? part :
          typeof part?.text === "string" ? part.text :
          typeof part?.content === "string" ? part.content : ""
        ).filter(Boolean).join("\n").trim();
        if (text) return text;
      }
      if (candidate.bgmGlobal || candidate.shotTimeline || candidate.timelineEvents || candidate.bgm || candidate.sfx) {
        return JSON.stringify(candidate);
      }
    }
  }
  return "";
}

function buildAuthoritativeShotTimeline(
  scenes: Scene[],
  shots: ShotInput[],
  sceneGapMs: number
): { phase4Shots: Phase4ShotTiming[]; totalDurationSec: number } {
  const sceneIds = new Set<number>();
  for (const scene of scenes) {
    if (!Number.isInteger(scene.sceneId) || sceneIds.has(scene.sceneId) ||
        !Number.isFinite(scene.audioDurationSec) || scene.audioDurationSec <= 0 ||
        typeof scene.displayText !== "string" || scene.displayText.length > 5000) {
      throw new Error("Data scene VO aktual tidak valid atau memiliki sceneId duplikat.");
    }
    sceneIds.add(scene.sceneId);
  }

  const shotIds = new Set<string>();
  for (const shot of shots) {
    if (typeof shot.shotId !== "string" || !shot.shotId.trim() || shot.shotId.length > 100 ||
        !Number.isInteger(shot.sceneId) || !Number.isFinite(shot.durationSec) || shot.durationSec <= 0 ||
        !sceneIds.has(shot.sceneId) || shotIds.has(shot.shotId)) {
      throw new Error("Data shot Fase 4 tidak valid, tidak dikenal, atau memiliki shotId duplikat.");
    }
    shotIds.add(shot.shotId);
  }

  const gapSec = sceneGapMs / 1000;
  let sceneCursor = 0;
  const phase4Shots: Phase4ShotTiming[] = [];

  for (const scene of scenes) {
    const sceneShots = shots.filter(shot => shot.sceneId === scene.sceneId);
    if (!sceneShots.length) throw new Error("Scene " + scene.sceneId + " belum memiliki shot Fase 4.");
    const shotDuration = sceneShots.reduce((sum, shot) => sum + shot.durationSec, 0);
    if (Math.abs(shotDuration - scene.audioDurationSec) > 0.02) {
      throw new Error(
        "Jumlah durasi shot Fase 4 pada Scene " + scene.sceneId +
        " (" + shotDuration.toFixed(2) + " dtk) tidak sama dengan durasi VO aktual (" +
        scene.audioDurationSec.toFixed(2) + " dtk). Periksa ulang storyboard sebelum membuat blueprint."
      );
    }

    let shotCursor = sceneCursor;
    for (const shot of sceneShots) {
      const startSec = round3(shotCursor);
      const endSec = round3(startSec + shot.durationSec);
      phase4Shots.push({
        shotId: shot.shotId,
        sceneId: shot.sceneId,
        startSec,
        endSec,
        durationSec: round3(endSec - startSec),
        composition: cleanText(shot.composition, 1400),
        lighting: cleanText(shot.lighting, 500),
        cameraMovement: cleanText(shot.cameraMovement, 80),
        imagePrompt: cleanText(shot.imagePrompt, 2500),
        videoPrompt: cleanText(shot.videoPrompt, 1500),
        phase5Guidance: shot.phase5Guidance
      });
      shotCursor = endSec;
    }
    sceneCursor = round3(shotCursor + gapSec);
  }

  const totalDurationSec = phase4Shots[phase4Shots.length - 1]?.endSec || 0;
  return { phase4Shots, totalDurationSec };
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
  if (!env.AI?.run) return json({ error: "Workers AI belum tersedia pada Preview." }, 503);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Body request bukan JSON valid." }, 400);
  }

  const category = cleanText(body.category, 100);
  const narrative = cleanText(body.narrativeStyle, 100);
  const title = cleanText(body.ideaTitle, 240);
  const creativeDirection = body?.creativeDirection && typeof body.creativeDirection === "object" ? body.creativeDirection : null;
  const projectId = cleanText(body.projectId, 100);
  const sceneGapValue = finite(body.sceneGapMs ?? 500);
  if (!category || !projectId) return json({ error: "Kategori dan projectId wajib diisi." }, 400);
  if (sceneGapValue === null || sceneGapValue < 0 || sceneGapValue > 2000) {
    return json({ error: "Jeda antar-scene harus berupa angka 0–2000 ms." }, 400);
  }
  if (!Array.isArray(body.audioScenes) || !body.audioScenes.length || body.audioScenes.length > 80 ||
      !Array.isArray(body.shots) || !body.shots.length || body.shots.length > 240) {
    return json({ error: "Input wajib Fase 5 tidak lengkap atau melewati batas scene/shot." }, 400);
  }

  const scenes: Scene[] = body.audioScenes.map((raw: any) => ({
    sceneId: raw?.sceneId,
    displayText: raw?.displayText,
    audioDurationSec: finite(raw?.audioDurationSec) ?? NaN,
    emotion: cleanText(raw?.emotion, 120),
    deliveryStyle: cleanText(raw?.deliveryStyle, 120),
    voiceDirection: cleanText(raw?.voiceDirection, 500),
    narrativeRole: cleanText(raw?.narrativeRole, 120),
    wordTimings: (Array.isArray(raw?.wordTimings) ? raw.wordTimings : []).slice(0, 300).flatMap((item: any) => {
      const word = cleanText(item?.word, 60);
      const startSec = finite(item?.startSec);
      const endSec = finite(item?.endSec);
      if (!word || startSec === null || endSec === null || startSec < 0 || endSec < startSec || endSec > (finite(raw?.audioDurationSec) ?? 0) + 0.25) return [];
      return [{ word, startSec: round3(startSec), endSec: round3(endSec) }];
    }).sort((a: WordTiming, b: WordTiming) => a.startSec - b.startSec)
  }));
  const shots: ShotInput[] = body.shots.map((raw: any) => ({
    shotId: raw?.shotId,
    sceneId: raw?.sceneId,
    durationSec: finite(raw?.durationSec) ?? NaN,
    composition: cleanText(raw?.composition, 1400),
    lighting: cleanText(raw?.lighting, 500),
    cameraMovement: cleanText(raw?.cameraMovement, 80),
    imagePrompt: cleanText(raw?.imagePrompt, 2500),
    videoPrompt: cleanText(raw?.videoPrompt, 1500),
    negativePrompt: cleanText(raw?.negativePrompt, 800),
    phase5Guidance: raw?.phase5Guidance && typeof raw.phase5Guidance === "object" ? {
      soundEvents: (Array.isArray(raw.phase5Guidance.soundEvents) ? raw.phase5Guidance.soundEvents : []).slice(0, 8).map((event: any) => ({ event: cleanText(event?.event, 80), role: cleanText(event?.role, 40), priority: cleanText(event?.priority, 20), intensity: cleanText(event?.intensity, 20), character: cleanText(event?.character, 160), timingHint: cleanText(event?.timingHint, 160) })).filter((event: any) => event.event),
      soundAtmosphere: cleanText(raw.phase5Guidance.soundAtmosphere, 300),
      musicDirection: cleanText(raw.phase5Guidance.musicDirection, 300),
      vfxDirection: cleanText(raw.phase5Guidance.vfxDirection, 300),
      avoidSounds: (Array.isArray(raw.phase5Guidance.avoidSounds) ? raw.phase5Guidance.avoidSounds : []).slice(0, 6).map((item: unknown) => cleanText(item, 120)).filter(Boolean)
    } : undefined
  }));

  let canonicalTimeline: ReturnType<typeof buildAuthoritativeShotTimeline>;
  try {
    canonicalTimeline = buildAuthoritativeShotTimeline(scenes, shots, Math.round(sceneGapValue));
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Timing storyboard Fase 4 tidak valid." }, 400);
  }

  const context = {
    category,
    narrativeStyle: narrative,
    creativeDirection,
    ideaTitle: title,
    voiceScenes: scenes.map(scene => ({
      sceneId: scene.sceneId,
      text: scene.displayText,
      durationSec: scene.audioDurationSec,
      emotion: scene.emotion || "",
      deliveryStyle: scene.deliveryStyle || "",
      voiceDirection: scene.voiceDirection || "",
      narrativeRole: scene.narrativeRole || "",
      sceneStartSec: canonicalTimeline.phase4Shots.find(shot => shot.sceneId === scene.sceneId)?.startSec ?? 0,
      wordTimings: (scene.wordTimings || []).map(item => ({
        word: item.word,
        startSec: item.startSec,
        endSec: item.endSec,
        globalStartSec: round3((canonicalTimeline.phase4Shots.find(shot => shot.sceneId === scene.sceneId)?.startSec ?? 0) + item.startSec),
        globalEndSec: round3((canonicalTimeline.phase4Shots.find(shot => shot.sceneId === scene.sceneId)?.startSec ?? 0) + item.endSec)
      }))
    })),
    authoritativeShotTimeline: canonicalTimeline.phase4Shots.map(shot => ({
      sceneId: shot.sceneId,
      shotId: shot.shotId,
      startSec: shot.startSec,
      endSec: shot.endSec,
      durationSec: shot.durationSec,
      composition: shot.composition || "",
      lighting: shot.lighting || "",
      cameraMovement: shot.cameraMovement || "",
      imagePrompt: shot.imagePrompt || "",
      videoPrompt: shot.videoPrompt || "",
      phase5Guidance: shot.phase5Guidance || null
    })),
    sceneGapMs: Math.round(sceneGapValue),
    timelineEndSec: canonicalTimeline.totalDurationSec
  };

  const prompt = `Kamu adalah Sound Design & Visual Post-Processing Director untuk video edukasi/motivasi.
Buat satu blueprint hybrid versi 2.0. Prioritaskan Soundza untuk pencarian SFX dan BGM. Jangan membuat nama efek di luar katalog internal.
KATALOG SFX (effectId -> label): ${JSON.stringify(SFX_CATALOG)}
KATALOG BGM (effectId -> label): ${JSON.stringify(BGM_CATALOG)}
KATALOG VFX (effectId -> label): ${JSON.stringify(VFX_CATALOG)}
MOOD SOUNDZA YANG DIIZINKAN: airy, heavy, metallic, bright, dark, punchy, soft, warm, glitchy, organic, cinematic, cartoony, retro.
GOOD_FOR SOUNDZA YANG DIIZINKAN: transition, reveal, build_up, impact_on_beat, notification, ui_click, footsteps, background_bed, intro, outro.
PRESET VISUAL OVERLAY YANG DIIZINKAN: vfx_film_grain, vfx_vignette_dark, vfx_red_pulse, vfx_amber_glow, none.
ATURAN WAJIB:
- Kembalikan tepat satu objek JSON tanpa markdown.
- Satu BGM global untuk seluruh video pada bgmGlobal. Pilih effectId dari KATALOG BGM. Sertakan label, baseVolume (0.08–0.25), swellVolume (0.25–0.55), dan soundzaQuery {q,mood}. Query BGM harus instrumental tanpa vokal; backend akan menambahkan type=music, vocals=none melalui endpoint pencarian, loop_seamless=true, dan fit_seconds sesuai durasi video.
- Baca setiap scene sebagai satu rangkaian cerita: gabungkan naskah VO (kejadian yang disebut, tindakan, benda, tempat, dan emosi) dengan imagePrompt, videoPrompt, composition, cameraMovement, serta phase5Guidance pada setiap shot. Visual context adalah sumber utama untuk mengenali apa yang benar-benar tampak; naskah memberi konteks sebab-akibat dan hal yang tidak tertangkap oleh satu frame.\n- Ubah setiap kejadian yang secara masuk akal dapat DIDENGAR menjadi cue SFX tersendiri: aksi manusia, langkah/gerakan, interaksi benda, mesin/kendaraan, suara hewan, cuaca/alam, suasana tempat/kerumunan, dampak, dan aksen transisi/emosi bila relevan. Jangan hanya mengulang nama contoh katalog.\n- Cakup semua kejadian audio-relevan yang didukung naskah dan visual. Umumnya 2–8 cue per shot; maksimal 8. Jangan mengisi kuota dengan suara dekoratif. Jika satu shot memiliki lebih dari 8 kejadian, gabungkan hanya kejadian yang secara akustik sejenis ke satu cue berlapis, dan jangan menghilangkan aksi utama. Jangan membuat suara untuk hal abstrak atau aktivitas yang tidak disebut/tidak tampak.\n- MICRO-TIMING WAJIB: gunakan wordTimings dari VO bila tersedia. Timestamp wordTimings relatif terhadap awal audio scene; globalStartSec/globalEndSec sudah dihitung backend dan menjadi acuan utama. Cocokkan kata/frasa pemicu dalam naskah dengan wordTimings, lalu tempatkan triggerAtSec pada globalStartSec kata paling relevan (atau awal frasa). Jangan memakai proporsi kalimat jika timestamp kata tersedia. Field timingReason wajib menjelaskan kata/aksi visual yang menjadi alasan dan sumber waktunya.\n- Jika wordTimings kosong/tidak tersedia, estimasi posisi kata secara proporsional dari urutan kata dalam displayText dan durasi audio scene; tandai timingReason dengan jelas sebagai estimasi, bukan timestamp aktual. Jangan mengklaim presisi milidetik.\n- SILANGKAN VISUAL + VO: cocokkan kata pemicu dengan composition/videoPrompt/phase5Guidance. Untuk aksi yang tampak bergerak dalam videoPrompt, gunakan urutan aksi/gerak yang tertulis untuk mengestimasi posisi di dalam shot; jangan mengarang timestamp gerak jika prompt hanya menggambarkan satu frame statis.\n- SFX TRANSISI: untuk cue role transition yang mengantar cut ke shot berikutnya, tempatkan triggerAtSec sekitar 0.20–0.30 detik sebelum akhir shot saat ini (gunakan shot.endSec - 0.25); jangan membuat transition cue pada shot terakhir tanpa cut berikutnya.\n- SFX AMBIENCE: mulai pada shot.startSec dan isi durasi shot (atau sampai shot.endSec), volume 0.15–0.25. Ambience bukan pengganti foley/aksi spesifik.\n- SFX FOLEY/ACCENT: letakkan tepat pada globalStartSec kata pemicu bila kata tersedia; untuk aksi visual gunakan estimasi posisi berdasarkan urutan aksi yang benar-benar tertulis. Durasi umumnya 0.3–1.5 detik dan volume 0.40–0.60, tetapi turunkan bila perlu agar tidak menutupi VO.\n- Setiap kejadian berbeda harus punya cueId unik, deskripsi soundzaQuery q yang spesifik (utamakan istilah pencarian bahasa Inggris yang natural), dan timingReason. Hindari query generik dan hindari dua cue yang mencari suara identik untuk peristiwa yang sama.\n- Prioritaskan ambience sebagai lapisan latar bila lokasi membutuhkannya, lalu foley/aksi spesifik yang terjadi, kemudian texture dan accent/transition. role salah satu transition/foley/ambient/accent/texture. Setiap cue harus memakai effectId terdekat dari KATALOG SFX, triggerAtSec global di dalam shot, volume 0.15–0.8, soundzaQuery {q,type,good_for,mood}. type hanya sound_effect atau ambience. good_for dan mood harus dari allowlist. q singkat, spesifik, maksimal 60 karakter. Setiap cue akan dicari terpisah secara otomatis di Soundza; pertahankan identitas cue dan shot asalnya.
- Maksimal satu visualOverlay per shot. preset harus salah satu dari allowlist. intensity 0–1. Gunakan none bila tidak ada alasan visual yang jelas.
- Jangan mengembalikan startSec/endSec untuk shot atau mengubah timing. Backend mengunci waktu dari authoritativeShotTimeline Fase 4 dan VO aktual. triggerAtSec hanya titik di dalam shot.
- Gunakan phase5Guidance dari Phase 4 sebagai petunjuk utama, lalu cocokkan dengan imagePrompt, videoPrompt, composition, aksi visual, narasi, mood, dan arahan delivery VO. Boleh memperkaya, menggabungkan, atau mengabaikan petunjuk yang tidak relevan.
- BGM tetap satu musik global, tetapi sertakan musicDirection dan emotionalArc per scene agar intensitas/mood berkembang sesuai cerita.
- SFX tidak boleh menutupi kata VO. Hindari cue dekoratif berlebihan; gunakan lapisan yang punya fungsi naratif.
- Jika tidak ada efek yang sesuai, gunakan sfxCues: [] dan preset none.
- Format JSON:
{"summary":"...","bgmGlobal":{"effectId":"cinematic_ambient","label":"Main Background Music","baseVolume":0.15,"swellVolume":0.4,"musicDirection":"...", "emotionalArc":[{"sceneId":1,"emotion":"curiosity","intensity":6,"direction":"restrained pulse"}],"soundzaQuery":{"q":"cinematic ambient underscore","mood":"cinematic"}},"shotTimeline":[{"shotId":"1A","visualOverlay":{"preset":"vfx_film_grain","intensity":0.25},"sfxCues":[{"cueId":"sfx_1A_1","effectId":"soft_whoosh","role":"transition","triggerAtSec":1.2,"durationSec":0.8,"volume":0.35,"timingReason":"Pre-roll sebelum cut shot berikutnya.","soundzaQuery":{"q":"soft air whoosh transition","type":"sound_effect","good_for":"transition","mood":"airy"}}]}],"reviewNotes":[]}
Input tervalidasi dan authoritative (gunakan hanya untuk memahami konteks; jangan mengubah timing):
${JSON.stringify(context)}`;

  try {
    const response = await env.AI.run(MODEL, {
      messages: [
        { role: "system", content: "Keluarkan satu objek JSON valid saja. Jangan mengarang effectId, mood, good_for, atau preset. Gunakan timestamp kata jika tersedia. Semua triggerAtSec adalah waktu global dan timingReason wajib. Jangan mengubah timing shot storyboard." },
        { role: "user", content: prompt }
      ],
      max_tokens: 6500,
      temperature: 0.1,
      top_p: 0.2,
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false }
    });

    const raw = extractModelText(response);
    if (!raw) {
      const responseKeys = response && typeof response === "object" ? Object.keys(response).join(", ") : typeof response;
      throw new Error("Gemma tidak mengembalikan teks pada format respons yang dikenali (bentuk respons: " + (responseKeys || "kosong") + ").");
    }
    const parsed = parseObject(raw);
    const blueprint = buildHybridBlueprintFromGemma({
      projectId,
      rawGemmaJson: parsed,
      phase4Shots: canonicalTimeline.phase4Shots,
      totalDurationSec: canonicalTimeline.totalDurationSec,
      inputScenes: scenes.length
    });
    return json(blueprint);
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : "Fase 5 gagal menghasilkan blueprint hybrid tervalidasi."
    }, 502);
  }
};
