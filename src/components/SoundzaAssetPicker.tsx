import { useEffect, useRef, useState, type FormEvent } from "react";

type SoundzaSound = {
  id: string;
  title: string;
  description: string;
  type: "sound_effect" | "music" | "ambience" | null;
  durationSec: number | null;
  tags: string[];
  previewUrl: string | null;
  soundUrl: string | null;
  licenseName: string;
  fileExtension: string | null;
};
type SearchType = "sound_effect" | "music" | "ambience";
type BindingSlot = { key: string; label: string; category: "sfx" | "bgm" | "vfx" };
type AutoSearchSuggestion = {
  cueId: string;
  slotKey: string;
  sceneId: number;
  shotId: string;
  label: string;
  query: { q: string; type: SearchType; mood: string; good_for?: string; fit_seconds: number };
};
type AutoSearchGroup = AutoSearchSuggestion & {
  searchId: string;
  sounds: SoundzaSound[];
  totalResults: number;
  loading: boolean;
  error: string;
};
type ImportedAsset = {
  assetId: string;
  category: "sfx" | "bgm" | "vfx";
  title: string;
  storagePath: string;
  storageBucket: string;
  soundzaId: string;
  targetSlot: string | null;
};

function soundRelevanceScore(sound: SoundzaSound, query: string): number {
  const tokens = query.toLocaleLowerCase("en").split(/[^a-z0-9]+/).filter(token =>
    token.length > 2 && !["the", "and", "for", "with", "from", "sound", "effect", "audio"].includes(token)
  );
  if (!tokens.length) return 0;
  const haystack = [sound.title, sound.description, ...sound.tags].join(" ").toLocaleLowerCase("en");
  return tokens.reduce((score, token) => score + (haystack.includes(token) ? (sound.title.toLocaleLowerCase("en").includes(token) ? 3 : 1) : 0), 0);
}

export function SoundzaAssetPicker({
  studioKey,
  onStudioKeyChange,
  onImported,
  slots,
  autoSearches = [],
  usedSoundzaIds = [],
}: {
  studioKey: string;
  onStudioKeyChange: (value: string) => void;
  onImported: (key: string, slot: string, asset: ImportedAsset) => void | Promise<void>;
  slots: BindingSlot[];
  autoSearches?: AutoSearchSuggestion[];
  usedSoundzaIds?: string[];
}) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("sound_effect");
  const [searchId, setSearchId] = useState("");
  const [sounds, setSounds] = useState<SoundzaSound[]>([]);
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [targetSlot, setTargetSlot] = useState("");
  const [autoGroups, setAutoGroups] = useState<AutoSearchGroup[]>([]);
  const [autoBindingScope, setAutoBindingScope] = useState("");
  const lastAutoRunKey = useRef("");

  function getKey() {
    const key = studioKey.trim() || window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD):")?.trim() || "";
    if (key && key !== studioKey) onStudioKeyChange(key);
    return key;
  }

  async function requestSounds(
    key: string,
    item: Pick<AutoSearchSuggestion, "query">
  ): Promise<{ searchId: string; sounds: SoundzaSound[]; totalResults: number }> {
    const params = new URLSearchParams({
      q: item.query.q,
      type: item.query.type,
      mood: item.query.mood,
      fit_seconds: String(item.query.fit_seconds),
    });
    if (item.query.good_for) params.set("good_for", item.query.good_for);
    const response = await fetch("/api/soundza/search?" + params.toString(), {
      headers: { "X-Studio-Upload-Key": key, Accept: "application/json" },
      cache: "no-store",
    });
    const payload = await response.json() as {
      sounds?: SoundzaSound[];
      searchId?: string;
      totalResults?: number;
      error?: string;
    };
    if (!response.ok || !Array.isArray(payload.sounds)) {
      throw new Error(payload.error || "Pencarian Soundza gagal.");
    }
    return {
      searchId: payload.searchId || "",
      sounds: payload.sounds,
      totalResults: payload.totalResults || payload.sounds.length,
    };
  }

  async function runAutoSearches(items: AutoSearchSuggestion[], force = false) {
    if (!items.length) {
      setAutoGroups([]);
      return;
    }
    const key = getKey();
    if (!key) {
      setAutoGroups(items.map(item => ({
        ...item, searchId: "", sounds: [], totalResults: 0, loading: false,
        error: "Pencarian otomatis menunggu kunci akses Studio.",
      })));
      return;
    }
    const signature = items.map(item => item.cueId + ":" + item.query.q + ":" + item.slotKey).join("|");
    const runKey = signature + ":" + key;
    if (!force && lastAutoRunKey.current === runKey) return;
    lastAutoRunKey.current = runKey;
    setAutoGroups(items.map(item => ({
      ...item, searchId: "", sounds: [], totalResults: 0, loading: true, error: "",
    })));

    const results = new Array<AutoSearchGroup>(items.length);
    let cursor = 0;
    const worker = async () => {
      while (cursor < items.length) {
        const index = cursor++;
        const item = items[index];
        try {
          const found = await requestSounds(key, item);
          results[index] = { ...item, ...found, loading: false, error: "" };
        } catch (reason) {
          results[index] = {
            ...item, searchId: "", sounds: [], totalResults: 0, loading: false,
            error: reason instanceof Error ? reason.message : "Pencarian Soundza gagal.",
          };
        }
        setAutoGroups(current => {
          const next = [...current];
          next[index] = results[index];
          return next;
        });
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, items.length) }, () => worker()));
  }

  useEffect(() => {
    if (!autoSearches.length) {
      setAutoGroups([]);
      return;
    }
    if (studioKey.trim()) {
      void runAutoSearches(autoSearches);
      return;
    }
    setAutoGroups(autoSearches.map(item => ({
      ...item, searchId: "", sounds: [], totalResults: 0, loading: false,
      error: "Hubungkan akses Studio untuk mulai mencari aset Soundza.",
    })));
    // Do not open a browser prompt from an effect; mobile browsers can block it.
  }, [autoSearches, studioKey]);

  async function searchSounds(event?: FormEvent) {
    event?.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setError("Masukkan kata pencarian minimal 2 karakter.");
      return;
    }
    const key = getKey();
    if (!key) return;
    setLoading(true);
    setError("");
    setStatus("");
    setSounds([]);
    setSearchId("");
    try {
      const found = await requestSounds(key, { query: { q, type, mood: "cinematic", fit_seconds: 8 } });
      setSounds(found.sounds);
      setSearchId(found.searchId);
      setStatus(found.sounds.length
        ? found.sounds.length + " hasil ditampilkan dari " + found.totalResults + " suara."
        : "Belum ada suara yang cocok. Coba kata kunci lain.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Pencarian Soundza gagal.");
    } finally {
      setLoading(false);
    }
  }

  async function addSound(sound: SoundzaSound, selectedSearchId = searchId, selectedSlot = targetSlot, keyOverride = ""): Promise<boolean> {
    const key = keyOverride || getKey();
    if (!key || !selectedSearchId || importingId) return false;
    setImportingId(sound.id);
    setError("");
    setStatus("Mengunduh satu file terpilih dan menyimpannya ke pustaka privat...");
    try {
      const response = await fetch("/api/soundza/import", {
        method: "POST",
        headers: {
          "X-Studio-Upload-Key": key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ soundId: sound.id, searchId: selectedSearchId, targetSlot: selectedSlot || null }),
      });
      const payload = await response.json() as {
        stored?: boolean; alreadyExists?: boolean; assetId?: string;
        category?: "sfx" | "bgm" | "vfx"; title?: string; storagePath?: string;
        storageBucket?: string; soundzaId?: string; targetSlot?: string | null; error?: string;
      };
      if (!response.ok || !payload.stored || !payload.assetId || !payload.category ||
          !payload.storagePath || !payload.storageBucket || !payload.soundzaId) {
        throw new Error(payload.error || "Suara gagal ditambahkan ke pustaka.");
      }
      const imported: ImportedAsset = {
        assetId: payload.assetId,
        category: payload.category,
        title: payload.title || sound.title,
        storagePath: payload.storagePath,
        storageBucket: payload.storageBucket,
        soundzaId: payload.soundzaId,
        targetSlot: payload.targetSlot || null,
      };
      await onImported(key, selectedSlot, imported);
      setStatus(selectedSlot
        ? (payload.alreadyExists ? "Aset sudah ada; cue berhasil diikat." : "Aset disimpan dan langsung diikat ke cue.")
        : (payload.alreadyExists ? "Suara ini sudah ada di pustaka privat." : "Berhasil menyimpan suara ke pustaka privat."));
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Impor suara Soundza gagal.");
      setStatus("");
      return false;
    } finally {
      setImportingId("");
    }
  }

  async function autoBindGroups(groups: AutoSearchGroup[], scope: string) {
    if (autoBindingScope || importingId) return;
    const ready = groups.filter(group => !group.loading && !group.error && group.searchId && group.sounds.length > 0);
    if (!ready.length) {
      setError("Belum ada hasil Soundza yang siap dipasang. Periksa kunci akses atau cari ulang cue terlebih dahulu.");
      return;
    }
    const key = getKey();
    if (!key) return;
    setAutoBindingScope(scope);
    setError("");
    let succeeded = 0;
    let failed = 0;
    let skippedDuplicateOrWeak = 0;
    const used = new Set(usedSoundzaIds.map(id => id.trim()).filter(Boolean));
    for (const group of ready) {
      const ranked = group.sounds
        .filter(sound => sound.type === group.query.type || sound.type == null)
        .map(sound => ({ sound, score: soundRelevanceScore(sound, group.query.q) }))
        .sort((a, b) => b.score - a.score);
      const candidate = ranked.find(item => item.score > 0 && !used.has(item.sound.id));
      if (!candidate) {
        skippedDuplicateOrWeak++;
        continue;
      }
      const ok = await addSound(candidate.sound, group.searchId, group.slotKey, key);
      if (ok) {
        succeeded++;
        used.add(candidate.sound.id);
      } else {
        failed++;
      }
    }
    setStatus("Pemasangan " + scope + " selesai: " + succeeded + " cue berhasil diikat" +
      (failed ? ", " + failed + " gagal" : "") +
      (skippedDuplicateOrWeak ? ", " + skippedDuplicateOrWeak + " dilewati karena kandidat kurang relevan atau duplikat" : "") + ".");
    setAutoBindingScope("");
  }

  const autoSceneIds = Array.from(new Set(autoGroups.map(group => group.sceneId))).sort((a, b) => a - b);
  const autoReadyCount = autoGroups.filter(group => !group.loading && !group.error && group.searchId && group.sounds.length > 0).length;

  return (
    <section className="soundza-picker" aria-label="Pencarian Soundza">
      <div className="soundza-picker-heading">
        <div>
          <span className="eyebrow">SOUND LIBRARY · PRIMARY SOURCE</span>
          <h3>AI mencari SFX otomatis dari Soundza</h3>
          <p>Setiap cue dicari secara terpisah berdasarkan cerita, arahan visual, suasana narasi, dan durasi shot. Pilih hasil yang paling cocok.</p>
        </div>
        <a href="https://soundza.com" target="_blank" rel="noreferrer">Powered by soundza ↗</a>
      </div>

      {autoGroups.length > 0 && (
        <div className="soundza-auto-groups">
          <div className="soundza-auto-heading">
            <strong>Hasil pencarian otomatis · {autoGroups.length} cue</strong>
            <button type="button" className="back-home" onClick={() => void runAutoSearches(autoSearches, true)} disabled={autoGroups.some(group => group.loading) || Boolean(autoBindingScope)}>
              Cari ulang semua cue
            </button>
          </div>
          <div className="soundza-auto-bulk-actions">
            {!studioKey.trim() && <button type="button" className="back-home" onClick={() => void runAutoSearches(autoSearches, true)} disabled={autoGroups.some(group => group.loading) || Boolean(autoBindingScope)}>
              Hubungkan akses Studio &amp; cari cue
            </button>}
            {autoSceneIds.map(sceneId => {
              const sceneGroups = autoGroups.filter(group => group.sceneId === sceneId);
              const readyCount = sceneGroups.filter(group => !group.loading && !group.error && group.searchId && group.sounds.length > 0).length;
              return <button type="button" key={sceneId} onClick={() => void autoBindGroups(sceneGroups, "Scene " + sceneId)} disabled={!readyCount || Boolean(autoBindingScope) || Boolean(importingId)}>
                {autoBindingScope === "Scene " + sceneId ? "Memasang Scene " + sceneId + "..." : "Pasang Semua SFX Scene " + sceneId + " (" + readyCount + ")"}
              </button>;
            })}
            <button type="button" className="button-primary" onClick={() => void autoBindGroups(autoGroups, "Semua Scene")} disabled={!autoReadyCount || Boolean(autoBindingScope) || Boolean(importingId)}>
              {autoBindingScope === "Semua Scene" ? "Memasang Semua Scene..." : "Pasang Semua Scene (" + autoReadyCount + ")"}
            </button>
          </div>
          <p className="soundza-auto-note">Hasil dikelompokkan sesuai Scene, Shot, dan cue asal. Tombol pilihan akan menyimpan aset sekaligus mengikatnya ke slot yang benar.</p>
          {autoGroups.map(group => (
            <article className="soundza-auto-group" key={group.cueId}>
              <header>
                <div>
                  <strong>Scene {group.sceneId} · Shot {group.shotId} — {group.label}</strong>
                  <small>{group.query.q} · {group.query.type === "ambience" ? "Ambience" : "SFX"} · {group.query.fit_seconds.toFixed(1)} dtk</small>
                </div>
                <span>{group.loading ? "Mencari..." : group.error ? "Perlu dicoba lagi" : group.sounds.length + " hasil"}</span>
              </header>
              {group.loading && <p className="soundza-status">Sedang mencari suara yang cocok di Soundza...</p>}
              {group.error && <p className="soundza-error" role="alert">{group.error}</p>}
              {!group.loading && !group.error && group.sounds.length === 0 && <p className="soundza-status">Belum ada hasil yang cocok untuk cue ini.</p>}
              {group.sounds.map(sound => (
                <div className="soundza-auto-result" key={sound.id}>
                  <div>
                    <strong>{sound.title}</strong>
                    <small>{sound.type === "ambience" ? "Ambience" : "SFX"}{sound.durationSec != null ? " · " + sound.durationSec.toFixed(1) + " detik" : ""}{sound.fileExtension ? " · " + sound.fileExtension.toUpperCase() : ""}</small>
                    {sound.description && <p>{sound.description}</p>}
                    {sound.previewUrl && <audio controls preload="none" src={sound.previewUrl}>Browser tidak mendukung preview audio.</audio>}
                  </div>
                  <button type="button" onClick={() => void addSound(sound, group.searchId, group.slotKey)} disabled={Boolean(importingId) || !group.searchId}>
                    {importingId === sound.id ? "Menyimpan..." : "Pilih & Ikat"}
                  </button>
                </div>
              ))}
            </article>
          ))}
        </div>
      )}

      <div className="soundza-type-tabs" role="group" aria-label="Jenis suara">
        <button type="button" className={type === "sound_effect" ? "is-active" : ""} aria-pressed={type === "sound_effect"} onClick={() => setType("sound_effect")}>SFX</button>
        <button type="button" className={type === "music" ? "is-active" : ""} aria-pressed={type === "music"} onClick={() => setType("music")}>Musik / BGM</button>
        <button type="button" className={type === "ambience" ? "is-active" : ""} aria-pressed={type === "ambience"} onClick={() => setType("ambience")}>Ambience</button>
      </div>
      <form className="soundza-search-form" onSubmit={event => void searchSounds(event)}>
        <input value={query} onChange={event => setQuery(event.target.value)} placeholder={type === "sound_effect" ? "Contoh: soft cinematic whoosh, footsteps..." : type === "music" ? "Contoh: warm inspirational piano, ambient..." : "Contoh: gentle rain, forest ambience..."} maxLength={200} />
        <button type="submit" disabled={loading}>{loading ? "Mencari..." : "Cari Soundza manual"}</button>
      </form>
      {error && <p className="soundza-error" role="alert">{error}</p>}
      {status && <p className="soundza-status" role="status">{status}</p>}
      {sounds.length > 0 && (
        <>
          <label className="field-label soundza-target-slot">Tujuan aset (opsional)
            <select value={targetSlot} onChange={event => setTargetSlot(event.target.value)} disabled={Boolean(importingId)}>
              <option value="">Simpan ke Pustaka saja</option>
              {slots.map(slot => <option key={slot.key} value={slot.key}>{slot.label}</option>)}
            </select>
          </label>
          <div className="soundza-results">
            {sounds.map(sound => (
              <article className="soundza-result" key={sound.id}>
                <div className="soundza-result-copy">
                  <strong>{sound.title}</strong>
                  <small>{sound.type === "sound_effect" ? "SFX" : sound.type === "music" ? "BGM" : "Ambience"}{sound.durationSec != null ? " · " + sound.durationSec.toFixed(1) + " detik" : ""}{sound.fileExtension ? " · " + sound.fileExtension.toUpperCase() : ""}</small>
                  {sound.description && <p>{sound.description}</p>}
                  {sound.tags.length > 0 && <span>{sound.tags.slice(0, 7).join(" · ")}</span>}
                  {sound.previewUrl ? <audio controls preload="none" src={sound.previewUrl}>Browser tidak mendukung preview audio.</audio> : <small>Preview belum tersedia untuk suara ini.</small>}
                </div>
                <div className="soundza-result-action">
                  <button type="button" onClick={() => void addSound(sound)} disabled={Boolean(importingId)}>{importingId === sound.id ? "Menyimpan..." : targetSlot ? "Tambahkan & Ikat" : "Simpan ke Pustaka"}</button>
                  {sound.soundUrl && <a href={sound.soundUrl} target="_blank" rel="noreferrer">Detail suara ↗</a>}
                  <small>{sound.licenseName}</small>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      <small className="soundza-picker-footnote">Suara mengikuti Soundza Standard License. File pilihan disimpan privat untuk proyek ini; tidak dibagikan sebagai file lepas. <a href="https://soundza.com/license" target="_blank" rel="noreferrer">Baca lisensi</a>.</small>
    </section>
  );
}
