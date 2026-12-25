interface Env {
  GEMINI_API_KEY?: string;
}

interface SentenceDirection {
  text: string;
  voice_direction?: string;
  deliveryStyle?: string;
  emotion?: string;
}

interface UIScenePayload {
  sceneId: number;
  text?: string;
  ttsText: string;
  narrativeRole?: string;
  emotion?: string;
  voice_direction?: string;
  deliveryStyle?: string;
  speakingRate?: number;
  pitch?: string;
  voiceName?: string;
  // Optional sentence-level directions. When present, each sentence is sent
  // as its own text part with its own speech_metadata annotation.
  sentenceDirections?: SentenceDirection[];
}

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

function durationFromWav(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (
    buffer.byteLength < 44 ||
    view.getUint32(0, false) !== 0x52494646 ||
    view.getUint32(8, false) !== 0x57415645
  ) {
    throw new Error("Respons TTS bukan WAV RIFF yang valid.");
  }

  let offset = 12;
  let byteRate = 0;
  let dataBytes = 0;

  while (offset + 8 <= buffer.byteLength) {
    const chunkId = view.getUint32(offset, false);
    const chunkSize = view.getUint32(offset + 4, true);
    const chunkStart = offset + 8;
    if (chunkStart + chunkSize > buffer.byteLength) {
      throw new Error("Chunk WAV terpotong.");
    }

    if (chunkId === 0x666d7420 && chunkSize >= 16) {
      byteRate = view.getUint32(chunkStart + 8, true);
    } else if (chunkId === 0x64617461) {
      dataBytes = chunkSize;
    }

    offset = chunkStart + chunkSize + (chunkSize % 2);
  }

  if (!byteRate || !dataBytes) {
    throw new Error("Header WAV tidak memiliki byte rate atau data chunk.");
  }
  return Number((dataBytes / byteRate).toFixed(3));
}

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const output: R[] = new Array(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(Math.max(1, limit), items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const index = nextIndex++;
      if (index >= items.length) return;
      output[index] = await fn(items[index], index);
    }
  });
  await Promise.all(workers);
  return output;
}

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function buildStyle(scene: UIScenePayload): string {
  const rate = Number.isFinite(Number(scene.speakingRate))
    ? Math.max(0.85, Math.min(1.15, Number(scene.speakingRate)))
    : 1;
  const pace =
    rate >= 1.05 ? "slightly brisk and energetic pace" :
    rate <= 0.95 ? "measured, deliberate, slightly slower pace" :
    "natural conversational pace";

  const pitch = cleanText(scene.pitch, 30).toLowerCase();
  const pitchCue =
    pitch === "low" ? "grounded, deeper vocal register" :
    pitch === "slightly-high" ? "slightly lifted, brighter vocal inflection" :
    "natural balanced vocal register";

  return [
    cleanText(scene.voice_direction, 700),
    cleanText(scene.deliveryStyle, 240),
    scene.emotion ? `Emotional delivery: ${cleanText(scene.emotion, 40)}.` : "",
    scene.narrativeRole ? `Narrative role: ${cleanText(scene.narrativeRole, 40)}.` : "",
    `Pacing: ${pace}; pitch: ${pitchCue}.`,
    "Speak natural Indonesian (Bahasa Indonesia). Respect punctuation and natural pauses. Read only the supplied transcript verbatim."
  ].filter(Boolean).join(" ").slice(0, 1400);
}

function buildContentParts(scene: UIScenePayload): Array<Record<string, unknown>> {
  // Validate against the exact original scene text before trimming anything for synthesis.
  // Sentence splitting intentionally preserves whitespace after punctuation, so comparing
  // against a trimmed string would falsely reject an otherwise identical transcript.
  const originalText = scene.ttsText || scene.text || "";
  const sourceText = originalText.trim();
  const sentenceDirections = Array.isArray(scene.sentenceDirections)
    ? scene.sentenceDirections
    : [];

  if (sentenceDirections.length) {
    const joinedText = sentenceDirections.map(item => item.text || "").join("");
    if (joinedText !== originalText) {
      throw new Error(
        `Arahan per kalimat scene ${scene.sceneId} tidak cocok dengan teks naskah. Audio dibatalkan agar teks tidak berubah.`
      );
    }

    return sentenceDirections.map(item => {
      const style = [
        cleanText(item.voice_direction, 700),
        cleanText(item.deliveryStyle, 240),
        item.emotion ? `Emotional delivery: ${cleanText(item.emotion, 40)}.` : "",
        "Speak natural Indonesian. Read only this sentence verbatim and respect its punctuation."
      ].filter(Boolean).join(" ").slice(0, 1200);

      return {
        type: "text",
        text: item.text,
        annotations: [{ type: "speech_metadata", style: style || buildStyle(scene) }]
      };
    });
  }

  return [{
    type: "text",
    text: sourceText,
    annotations: [{ type: "speech_metadata", style: buildStyle(scene) }]
  }];
}

function extractAudioBase64(payload: any): string | null {
  if (typeof payload?.output_audio?.data === "string") {
    return payload.output_audio.data;
  }

  const steps = Array.isArray(payload?.steps) ? payload.steps : [];
  for (let stepIndex = steps.length - 1; stepIndex >= 0; stepIndex--) {
    const content = Array.isArray(steps[stepIndex]?.content)
      ? steps[stepIndex].content
      : [];
    for (let partIndex = content.length - 1; partIndex >= 0; partIndex--) {
      const part = content[partIndex];
      if (part?.type === "audio" && typeof part.data === "string") {
        return part.data;
      }
    }
  }
  return null;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const origin = request.headers.get("Origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return json({ error: "Origin tidak diizinkan." }, 403);
  }

  if (!env.GEMINI_API_KEY) {
    return json({
      error: "Secret GEMINI_API_KEY belum dipasang pada Cloudflare Pages Preview."
    }, 503);
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return json({ error: "JSON permintaan tidak valid." }, 400);
  }

  const scenes: UIScenePayload[] = Array.isArray(body?.scenes) ? body.scenes : [];
  if (!scenes.length || scenes.length > 80) {
    return json({ error: "Jumlah scene harus antara 1 sampai 80." }, 400);
  }
  if (scenes.some(scene =>
    !Number.isInteger(scene.sceneId) ||
    typeof scene.ttsText !== "string" ||
    !scene.ttsText.trim() ||
    scene.ttsText.length > 1800
  )) {
    return json({ error: "Ada scene tanpa teks valid atau teks melebihi 1.800 karakter." }, 400);
  }

  try {
    const rendered = await mapLimit(scenes, 3, async scene => {
      const sourceText = (scene.ttsText || scene.text || "").trim();
      if (!sourceText) throw new Error(`Teks naskah kosong pada scene ${scene.sceneId}.`);

      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY!
          },
          body: JSON.stringify({
            model: "gemini-3.8-flash-tts",
            input: [{
              type: "user_input",
              content: buildContentParts(scene)
            }],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [{
                voice: cleanText(scene.voiceName, 50) || "Kore"
              }]
            }
          })
        }
      );

      if (!response.ok) {
        const detail = (await response.text()).slice(0, 500);
        throw new Error(
          `Gemini TTS gagal pada scene ${scene.sceneId} (HTTP ${response.status}): ${detail}`
        );
      }

      const payload: any = await response.json();
      const audioBase64 = extractAudioBase64(payload);
      if (!audioBase64) {
        throw new Error(`Gemini tidak mengembalikan audio untuk scene ${scene.sceneId}.`);
      }

      const binary = atob(audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) {
        bytes[index] = binary.charCodeAt(index);
      }

      const audioDurationSec = durationFromWav(bytes.buffer);
      return {
        sceneId: scene.sceneId,
        audioDataUrl: "data:audio/wav;base64," + audioBase64,
        audioDurationSec,
        sceneDurationSec: Number((audioDurationSec + 0.35).toFixed(3))
      };
    });

    return json({
      scenes: rendered,
      totalAudioDurationSec: Number(
        rendered.reduce((sum, scene) => sum + scene.audioDurationSec, 0).toFixed(3)
      ),
      totalTimelineDurationSec: Number(
        rendered.reduce((sum, scene) => sum + scene.sceneDurationSec, 0).toFixed(3)
      ),
      model: "gemini-3.8-flash-tts",
      api: "Gemini API v1beta Interactions",
      audioFormat: "audio/wav",
      concurrency: 3
    });
  } catch (error) {
    return json({
      error: error instanceof Error
        ? error.message
        : "Gemini TTS gagal menghasilkan audio."
    }, 502);
  }
};
