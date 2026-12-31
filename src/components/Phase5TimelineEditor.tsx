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
  onVfxChange,
  onBgmChange,
  onSceneGapChange,
  onRender,
  onSave,
}: Phase5TimelineEditorProps) {
  const bgmAssets = library.filter(asset => asset.category === "bgm");
  const vfxAssets = library.filter(asset => asset.category === "vfx");
  const scenesWithVfx = scenes.filter(scene => scene.vfx.length > 0);

  return (
    <section className="phase5-timeline-editor" aria-label="Pengaturan lanjutan Fase 5">
      <details className="phase5-advanced-details">
        <summary>
          <span><strong>Pengaturan lanjutan</strong><small>BGM · VFX · jeda scene · render master</small></span>
          <b>＋</b>
        </summary>
        <div className="phase5-advanced-content">
          <header className="phase5-editor-header">
            <div>
              <span className="eyebrow">STEP 5C · MASTER MIX</span>
              <h3>Pengaturan audio &amp; visual lanjutan</h3>
              <p>Pengaturan SFX per cue tersedia langsung pada kartu Scene/Shot di atas.</p>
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

          {scenesWithVfx.length > 0 && (
            <div className="phase5-editor-vfx-list">
              <strong>Overlay VFX per scene</strong>
              {scenesWithVfx.map(scene => (
                <article className="phase5-editor-scene" key={scene.sceneId}>
                  <strong>SCENE {String(scene.sceneId).padStart(2, "0")}</strong>
                  {scene.vfx.map(cue => (
                    <label className="phase5-editor-vfx" key={cue.key}>
                      <span>{cue.name}{cue.shotId ? " · Shot " + cue.shotId : ""}</span>
                      <select value={cue.selectedAssetId} onChange={event => onVfxChange(cue.key, event.target.value)}>
                        <option value="">Tanpa VFX</option>
                        {vfxAssets.map(asset => <option key={asset.id} value={asset.id}>{asset.title}</option>)}
                      </select>
                    </label>
                  ))}
                </article>
              ))}
            </div>
          )}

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
        </div>
      </details>
    </section>
  );
}
