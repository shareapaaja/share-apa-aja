import React from "react";

export interface Phase5EditorAsset {
  id: string;
  category: "sfx" | "bgm" | "vfx";
  title: string;
  durationMs: number;
  defaultGain: number;
  signedUrl: string;
}

export interface Phase5EditorCue {
  key: string;
  sceneId: number;
  shotId?: string | null;
  name: string;
  reason?: string;
  offsetMs: number;
  durationMs: number;
  volume: number;
  selectedAssetId: string;
}

export interface Phase5EditorScene {
  sceneId: number;
  narrationText: string;
  voDurationMs: number;
  imagePreviewUrl?: string;
  sfx: Phase5EditorCue[];
  vfx: Array<{
    key: string;
    shotId?: string | null;
    name: string;
    selectedAssetId: string;
  }>;
}

export interface Phase5TimelineEditorProps {
  scenes: Phase5EditorScene[];
  library: Phase5EditorAsset[];
  bgm: { selectedAssetId: string; volume: number; duckingVolume: number } | null;
  sceneGapMs: number;
  dirty: boolean;
  previewUrl: string | null;
  totalDurationMs: number;
  rendering: boolean;
  saving: boolean;
  canRender: boolean;
  canSave: boolean;
  status: string;
  error: string;
  onSfxChange: (key: string, patch: Partial<Pick<Phase5EditorCue, "offsetMs" | "volume" | "selectedAssetId">>) => void;
  onVfxChange: (key: string, assetId: string) => void;
  onBgmChange: (patch: { selectedAssetId?: string; volume?: number; duckingVolume?: number }) => void;
  onSceneGapChange: (value: number) => void;
  onRender: () => void;
  onSave: () => void;
}

const percent = (value: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, (value / total) * 100)) : 0;

export function Phase5TimelineEditor({
  scenes,
  library,
  bgm,
  sceneGapMs,
  dirty,
  previewUrl,
  totalDurationMs,
  rendering,
  saving,
  canRender,
  canSave,
  status,
  error,
  onSfxChange,
  onVfxChange,
  onBgmChange,
  onSceneGapChange,
  onRender,
  onSave,
}: Phase5TimelineEditorProps) {
  const sfxAssets = library.filter(asset => asset.category === "sfx");
  const bgmAssets = library.filter(asset => asset.category === "bgm");
  const vfxAssets = library.filter(asset => asset.category === "vfx");

  return (
    <section className="phase5-timeline-editor" aria-label="Editor timeline Fase 5">
      <header className="phase5-editor-header">
        <div>
          <span className="eyebrow">STEP 5C · PREVIEW & TIMELINE EDITOR</span>
          <h3>Editor Timeline SFX · BGM · VFX</h3>
          <p>Atur titik masuk efek dan level audio sebelum membuat master mix.</p>
        </div>
        <label className="phase5-gap-control">
          Jeda antar-scene
          <input type="number" min="0" max="2000" step="50" value={sceneGapMs}
            onChange={event => onSceneGapChange(Math.max(0, Math.min(2000, Number(event.target.value) || 0)))} />
          <span>ms</span>
        </label>
      </header>

      {bgm && (
        <section className="phase5-editor-bgm">
          <div className="phase5-editor-row">
            <div>
              <span className="eyebrow">BGM UTAMA · AUTO-DUCKING</span>
              <strong>{bgmAssets.find(asset => asset.id === bgm.selectedAssetId)?.title || "Pilih BGM dari pustaka"}</strong>
            </div>
            <label>
              Pilih BGM
              <select value={bgm.selectedAssetId} onChange={event => onBgmChange({ selectedAssetId: event.target.value })}>
                <option value="">Tanpa BGM</option>
                {bgmAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}
              </select>
            </label>
          </div>
          <div className="phase5-editor-sliders">
            <label>Volume normal · {Math.round(bgm.volume * 100)}%
              <input type="range" min="0" max="0.6" step="0.01" value={bgm.volume}
                onChange={event => onBgmChange({ volume: Number(event.target.value) })} />
            </label>
            <label>Volume saat VO · {Math.round(bgm.duckingVolume * 100)}%
              <input type="range" min="0" max="0.3" step="0.01" value={bgm.duckingVolume}
                onChange={event => onBgmChange({ duckingVolume: Math.min(Number(event.target.value), bgm.volume) })} />
            </label>
          </div>
        </section>
      )}

      <div className="phase5-editor-scenes">
        {scenes.map(scene => (
          <article className="phase5-editor-scene" key={scene.sceneId}>
            <div className="phase5-editor-scene-heading">
              <div><strong>SCENE {String(scene.sceneId).padStart(2, "0")}</strong><span>{(scene.voDurationMs / 1000).toFixed(2)} detik VO</span></div>
            </div>
            {scene.imagePreviewUrl && <img className="phase5-editor-image" src={scene.imagePreviewUrl} alt={"Pratinjau visual Scene " + scene.sceneId} />}
            <p className="phase5-editor-narration">{scene.narrationText}</p>

            <div className="phase5-editor-track" aria-label={"Timeline VO Scene " + scene.sceneId}>
              <div className="phase5-editor-track-vo">TRACK VO</div>
              {scene.sfx.map(cue => (
                <span key={cue.key} className="phase5-editor-marker"
                  title={cue.name + " · " + cue.offsetMs + " ms"}
                  style={{ left: percent(cue.offsetMs, scene.voDurationMs) + "%" }} />
              ))}
            </div>

            {scene.sfx.map(cue => (
              <div className="phase5-editor-cue" key={cue.key}>
                <div className="phase5-editor-row">
                  <strong>🔊 {cue.name}{cue.shotId ? " · Shot " + cue.shotId : ""}</strong>
                  <button type="button" className="phase5-editor-remove"
                    onClick={() => onSfxChange(cue.key, { selectedAssetId: "" })}>Lepas aset</button>
                </div>
                <label>Pilih aset SFX
                  <select value={cue.selectedAssetId} onChange={event => onSfxChange(cue.key, { selectedAssetId: event.target.value })}>
                    <option value="">Pilih SFX...</option>
                    {sfxAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}
                  </select>
                </label>
                <div className="phase5-editor-sliders">
                  <label>Posisi masuk · {cue.offsetMs} ms
                    <input type="range" min="0" max={Math.max(0, scene.voDurationMs - Math.min(cue.durationMs || 500, 500))}
                      step="10" value={Math.min(cue.offsetMs, Math.max(0, scene.voDurationMs - Math.min(cue.durationMs || 500, 500)))}
                      onChange={event => onSfxChange(cue.key, { offsetMs: Number(event.target.value) })} />
                  </label>
                  <label>Volume · {Math.round(cue.volume * 100)}%
                    <input type="range" min="0" max="1" step="0.02" value={cue.volume}
                      onChange={event => onSfxChange(cue.key, { volume: Number(event.target.value) })} />
                  </label>
                </div>
              </div>
            ))}

            {scene.vfx.map(cue => (
              <label className="phase5-editor-vfx" key={cue.key}>
                <span>Overlay VFX{cue.shotId ? " · Shot " + cue.shotId : ""} · {cue.name}</span>
                <select value={cue.selectedAssetId} onChange={event => onVfxChange(cue.key, event.target.value)}>
                  <option value="">Tanpa VFX</option>
                  {vfxAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}
                </select>
              </label>
            ))}
            {scene.sfx.length === 0 && <small className="phase5-editor-muted">Tidak ada cue SFX untuk scene ini.</small>}
            {scene.vfx.length === 0 && <small className="phase5-editor-muted">Tidak ada cue VFX untuk scene ini.</small>}
          </article>
        ))}
      </div>

      {error && <div className="director-error" role="alert">{error}</div>}
      {status && <p className="phase5-editor-status" role="status">{status}</p>}

      {previewUrl && (
        <div className="phase5-editor-preview">
          <div className="phase5-editor-row">
            <strong>Preview Master Derived Mix {dirty ? "· PERLU RENDER ULANG" : "· TERBARU"}</strong>
            <span>{(totalDurationMs / 1000).toFixed(2)} detik</span>
          </div>
          <audio controls preload="metadata" src={previewUrl} />
        </div>
      )}

      <footer className="phase5-editor-actions">
        <button type="button" className="button-primary" onClick={onRender} disabled={rendering || !canRender}>
          {rendering ? "Merender Preview..." : "Render Preview Mix"}
        </button>
        <button type="button" className="button-primary" onClick={onSave} disabled={saving || !canSave}>
          {saving ? "Menyimpan ke Supabase..." : "Simpan Fase 5 ke Supabase"}
        </button>
        {dirty && <small>Konfigurasi berubah. Render ulang preview sebelum menyimpan.</small>}
      </footer>
    </section>
  );
}
