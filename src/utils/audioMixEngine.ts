export interface SceneVoTrack {
  sceneId: number;
  signedUrl: string;
  durationMs: number;
}

export interface SceneSfxCue {
  sceneId: number;
  signedUrl: string;
  offsetMs: number;
  durationMs?: number;
  volume: number;
  fadeInMs?: number;
  fadeOutMs?: number;
  duckDuringVo?: boolean;
}

export interface BgmTrackConfig {
  signedUrl: string;
  volume: number;
  duckingVolume: number;
  fadeInMs?: number;
  fadeOutMs?: number;
}

export interface DerivedMixResult {
  wavBlob: Blob;
  totalDurationMs: number;
  sceneStarts: Array<{ sceneId: number; startMs: number; durationMs: number }>;
}

const SAMPLE_RATE = 44_100;
const MAX_DURATION_MS = 5 * 60 * 1000;
const MAX_WAV_BYTES = 25 * 1024 * 1024;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

async function fetchAndDecodeAudio(ctx: BaseAudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url, { credentials: "omit", cache: "no-store" });
  if (!response.ok) throw new Error(`Gagal mengunduh aset audio (HTTP ${response.status}).`);
  const bytes = await response.arrayBuffer();
  if (!bytes.byteLength) throw new Error("Aset audio kosong.");
  return ctx.decodeAudioData(bytes.slice(0));
}

function mergeIntervals(intervals: Array<{ start: number; end: number }>) {
  const sorted = intervals.filter(item => item.end > item.start).sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [];
  for (const item of sorted) {
    const last = merged[merged.length - 1];
    if (last && item.start <= last.end + 0.28) last.end = Math.max(last.end, item.end);
    else merged.push({ ...item });
  }
  return merged;
}

function scheduleBgmDucking(
  gain: GainNode,
  intervals: Array<{ start: number; end: number }>,
  duckRatio: number,
  totalSec: number
) {
  const param = gain.gain;
  const merged = mergeIntervals(intervals);
  param.setValueAtTime(1, 0);
  for (const interval of merged) {
    const start = clamp(interval.start, 0, totalSec);
    const end = clamp(interval.end, start, totalSec);
    if (start <= 0) {
      param.setValueAtTime(duckRatio, 0);
    } else {
      param.setValueAtTime(1, Math.max(0, start - 0.12));
      param.linearRampToValueAtTime(duckRatio, start);
    }
    const recoverAt = Math.min(totalSec, end + 0.16);
    if (recoverAt > end) param.linearRampToValueAtTime(1, recoverAt);
  }
}

/**
 * Render VO + scene-relative SFX + ducked BGM into a stereo PCM WAV.
 * VO timeline positions are based on decoded MP3 duration, not the supplied estimate.
 */
export async function renderDerivedAudioMix(params: {
  voTracks: SceneVoTrack[];
  sfxCues: SceneSfxCue[];
  bgm?: BgmTrackConfig;
  sceneGapMs?: number;
}): Promise<DerivedMixResult> {
  const { voTracks, sfxCues, bgm, sceneGapMs = 300 } = params;
  if (!voTracks.length) throw new Error("Tidak ada VO untuk dirender.");
  if (voTracks.length > 100 || sfxCues.length > 500) throw new Error("Jumlah track melebihi batas Audio Mixer.");
  if (!Number.isFinite(sceneGapMs) || sceneGapMs < 0 || sceneGapMs > 5000) throw new Error("Jeda antar-scene tidak valid.");

  const sortedVos = [...voTracks].sort((a, b) => a.sceneId - b.sceneId);
  const sceneIds = new Set<number>();
  for (const vo of sortedVos) {
    if (!Number.isInteger(vo.sceneId) || vo.sceneId < 0 || sceneIds.has(vo.sceneId)) throw new Error("Scene ID VO tidak valid atau duplikat.");
    if (!vo.signedUrl || !Number.isFinite(vo.durationMs) || vo.durationMs <= 0) throw new Error("URL atau durasi VO tidak valid.");
    sceneIds.add(vo.sceneId);
  }
  for (const cue of sfxCues) {
    if (!sceneIds.has(cue.sceneId)) throw new Error(`SFX merujuk Scene ${cue.sceneId} yang tidak memiliki VO.`);
    if (!cue.signedUrl || !Number.isFinite(cue.offsetMs) || cue.offsetMs < 0 ||
        (cue.durationMs !== undefined && (!Number.isFinite(cue.durationMs) || cue.durationMs <= 0))) {
      throw new Error("Offset, durasi, atau URL SFX tidak valid.");
    }
  }

  const decodeCtx = new OfflineAudioContext(2, SAMPLE_RATE, SAMPLE_RATE);
  const decodedVos = await Promise.all(sortedVos.map(async vo => ({
    ...vo,
    buffer: await fetchAndDecodeAudio(decodeCtx, vo.signedUrl)
  })));

  const sceneStartMap = new Map<number, number>();
  const sceneDurationMap = new Map<number, number>();
  let cursorMs = 0;
  for (const vo of decodedVos) {
    const actualDurationMs = vo.buffer.duration * 1000;
    sceneStartMap.set(vo.sceneId, cursorMs);
    sceneDurationMap.set(vo.sceneId, actualDurationMs);
    cursorMs += actualDurationMs + sceneGapMs;
  }
  const totalDurationMs = Math.max(1000, cursorMs - sceneGapMs);
  if (totalDurationMs > MAX_DURATION_MS) throw new Error("Durasi hasil mix melebihi batas 5 menit.");

  const [decodedSfx, decodedBgm] = await Promise.all([
    Promise.all(sfxCues.map(async cue => {
      const sceneStartMs = sceneStartMap.get(cue.sceneId)!;
      const sceneDurationMs = sceneDurationMap.get(cue.sceneId)!;
      if (cue.offsetMs > sceneDurationMs) throw new Error(`SFX pada Scene ${cue.sceneId} berada di luar durasi VO scene.`);
      return {
        ...cue,
        volume: clamp(cue.volume, 0, 1),
        fadeInMs: clamp(cue.fadeInMs ?? 50, 0, 5000),
        fadeOutMs: clamp(cue.fadeOutMs ?? 120, 0, 5000),
        duckDuringVo: cue.duckDuringVo !== false,
        startMs: sceneStartMs + cue.offsetMs,
        buffer: await fetchAndDecodeAudio(decodeCtx, cue.signedUrl)
      };
    })),
    bgm ? fetchAndDecodeAudio(decodeCtx, bgm.signedUrl) : Promise.resolve(null)
  ]);

  const totalSamples = Math.ceil((totalDurationMs / 1000) * SAMPLE_RATE);
  const offlineCtx = new OfflineAudioContext(2, totalSamples, SAMPLE_RATE);
  const master = offlineCtx.createDynamicsCompressor();
  master.threshold.setValueAtTime(-3, 0);
  master.knee.setValueAtTime(6, 0);
  master.ratio.setValueAtTime(8, 0);
  master.attack.setValueAtTime(0.003, 0);
  master.release.setValueAtTime(0.18, 0);
  master.connect(offlineCtx.destination);

  const voIntervals: Array<{ start: number; end: number }> = [];
  for (const vo of decodedVos) {
    const startSec = (sceneStartMap.get(vo.sceneId) || 0) / 1000;
    const source = offlineCtx.createBufferSource();
    source.buffer = vo.buffer;
    source.connect(master);
    source.start(startSec);
    voIntervals.push({ start: startSec, end: startSec + vo.buffer.duration });
  }

  for (const sfx of decodedSfx) {
    const startSec = sfx.startMs / 1000;
    if (startSec >= totalDurationMs / 1000) continue;
    const source = offlineCtx.createBufferSource();
    const duckGain = offlineCtx.createGain();
    const envelopeGain = offlineCtx.createGain();
    source.buffer = sfx.buffer;
    const requestedDurationSec = sfx.durationMs === undefined
      ? sfx.buffer.duration
      : Math.min(sfx.buffer.duration, sfx.durationMs / 1000);
    const endSec = Math.min(totalDurationMs / 1000, startSec + requestedDurationSec);
    const audibleDurationSec = Math.max(0, endSec - startSec);
    if (audibleDurationSec <= 0) continue;
    const fadeInSec = Math.min(sfx.fadeInMs / 1000, audibleDurationSec / 2);
    const fadeOutSec = Math.min(sfx.fadeOutMs / 1000, audibleDurationSec / 2);
    envelopeGain.gain.setValueAtTime(0.0001, startSec);
    if (fadeInSec > 0) envelopeGain.gain.linearRampToValueAtTime(sfx.volume, startSec + fadeInSec);
    else envelopeGain.gain.setValueAtTime(sfx.volume, startSec);
    if (fadeOutSec > 0 && endSec - fadeOutSec > startSec + fadeInSec) {
      envelopeGain.gain.setValueAtTime(sfx.volume, endSec - fadeOutSec);
      envelopeGain.gain.linearRampToValueAtTime(0.0001, endSec);
    } else if (fadeOutSec > 0) {
      envelopeGain.gain.linearRampToValueAtTime(0.0001, endSec);
    }
    if (sfx.duckDuringVo) scheduleBgmDucking(duckGain, voIntervals, 0.46, totalDurationMs / 1000);
    else duckGain.gain.setValueAtTime(1, 0);
    source.connect(duckGain);
    duckGain.connect(envelopeGain);
    envelopeGain.connect(master);
    source.start(startSec, 0, audibleDurationSec);
    source.stop(endSec);
  }

  if (bgm && decodedBgm) {
    const source = offlineCtx.createBufferSource();
    const duckGain = offlineCtx.createGain();
    const volumeGain = offlineCtx.createGain();
    const normalVolume = clamp(bgm.volume, 0, 1);
    const duckVolume = clamp(bgm.duckingVolume, 0, normalVolume);
    const duckRatio = normalVolume > 0 ? duckVolume / normalVolume : 0;
    const totalSec = totalDurationMs / 1000;
    const fadeInEnd = Math.min(clamp(bgm.fadeInMs ?? 1000, 0, totalDurationMs) / 1000, totalSec / 2);
    const fadeOutStart = Math.max(fadeInEnd, totalSec - clamp(bgm.fadeOutMs ?? 1500, 0, totalDurationMs) / 1000);
    source.buffer = decodedBgm;
    source.loop = true;
    volumeGain.gain.setValueAtTime(0.0001, 0);
    volumeGain.gain.linearRampToValueAtTime(normalVolume, fadeInEnd);
    volumeGain.gain.setValueAtTime(normalVolume, fadeOutStart);
    volumeGain.gain.linearRampToValueAtTime(0.0001, totalSec);
    scheduleBgmDucking(duckGain, voIntervals, duckRatio, totalSec);
    source.connect(duckGain);
    duckGain.connect(volumeGain);
    volumeGain.connect(master);
    source.start(0);
    source.stop(totalSec);
  }

  const rendered = await offlineCtx.startRendering();
  const wavBlob = audioBufferToWavBlob(rendered);
  if (wavBlob.size > MAX_WAV_BYTES) {
    throw new Error("File WAV melebihi batas upload Studio 25 MB. Kurangi durasi/track atau gunakan encoder MP3 pada tahap berikutnya.");
  }
  return {
    wavBlob,
    totalDurationMs: Math.round(totalDurationMs),
    sceneStarts: decodedVos.map(vo => ({
      sceneId: vo.sceneId,
      startMs: Math.round(sceneStartMap.get(vo.sceneId) || 0),
      durationMs: Math.round(vo.buffer.duration * 1000)
    }))
  };
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataLength = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(arrayBuffer);
  const writeString = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataLength, true);

  const channelData = Array.from({ length: channels }, (_, channel) => buffer.getChannelData(channel));
  let offset = 44;
  for (let i = 0; i < buffer.length; i += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = clamp(channelData[channel][i], -1, 1);
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: "audio/wav" });
}
