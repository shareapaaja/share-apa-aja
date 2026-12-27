import { useEffect, useMemo, useRef, useState } from "react";
import { deleteScript, listScripts, loadWorkspace, saveScript, saveWorkspace, type ScriptRecord, type ScriptVersion } from "./lib/script-storage";
import { downloadJsonFile } from "./lib/capcut-handoff";
import { renderDerivedAudioMix } from "./utils/audioMixEngine";
import { autoMatchProductionAssets, type LibraryAssetItem } from "./utils/assetTagMatcher";
import { Phase5TimelineEditor } from "./components/Phase5TimelineEditor";

type Page = "home" | "ideas" | "story" | "library" | "voice" | "director";
type Category = { slug: string; name: string; icon: string; description: string; coverage: string };
type IdeaBrief = {
  rawSeed: { coreFact: string; educationalAngle: string; motivationalAngle: string; evidence: Array<{ publisher: string; url: string; claim: string }> };
  workingTitle: string; coreAngle: string;
  personalImpact: { directImpact: string; mostAffected: string; relevance: string; evidenceBasis: string };
  emotion: { primary: string; supporting: string[]; styleWords: string[]; reason: string };
  conflictMap: { incitingIncident: string; expectation: string; development: string; gap: string; payoff: string };
  openLoop: string; hooks: Array<{ type: string; text: string }>; bestHookIndex: number;
  audienceValue: string; practicalValue: { steps: string[]; classification: string; note: string };
  handoff: { factsToPreserve: string[]; claimsToAvoid: string[]; conflictToDevelop: string; emotionalDirection: string; openLoopToPay: string; payoff: string; verifyBeforeScript: string[] };
  research: { status: string; crossCheckSummary: string; sources: Array<{ title: string; publisher: string; url: string; publishedAt: string; excerpt: string }> };
  warnings: string[];
};
type Idea = { id: string; title: string; hook: string; summary: string; format: string; score: number; reason: string; category: string; sourceType?: "trend" | "news" | "api"; publishedAt?: string; source?: string; sourceUrl?: string; evidenceUrl?: string; articleUrl?: string; url?: string; link?: string; sourceExcerpt?: string; hashtag?: string; posts?: number; views?: number; rank?: number; trendPeriod?: string; checkedAt?: string; strongTrend?: boolean; freshnessLabel?: string; ageDays?: number | null; publisherScore?: number; contextSource?: string; contextUrl?: string; trendTopic?: string; trendDescription?: string; sampleCaptions?: string[]; categoryLabel?: string; trendLevel?: string; creativeBrief?: IdeaBrief; selectedHook?: { type: string; text: string }; subcategories?: string[] };

const categories: Category[] = [
  { slug: "alam", name: "Alam", icon: "🏞️", description: "Fenomena alam, bumi, iklim, lingkungan, dan ekosistem.", coverage: "Alam & lingkungan" },
  { slug: "fesyen-kecantikan", name: "Fesyen & Kecantikan", icon: "💄", description: "Edukasi gaya berpakaian, perawatan, kecantikan, dan industri fesyen.", coverage: "Fesyen & kecantikan" },
  { slug: "gaya-hidup", name: "Gaya hidup", icon: "🪴", description: "Kebiasaan, pengembangan diri, produktivitas, relasi, dan kehidupan sehari-hari.", coverage: "Gaya hidup" },
  { slug: "hewan-peliharaan", name: "Hewan Peliharaan", icon: "🐱", description: "Perilaku, perawatan, kesehatan, dan kesejahteraan hewan peliharaan.", coverage: "Hewan peliharaan" },
  { slug: "humor", name: "Humor", icon: "🐤", description: "Humor cerdas, komedi, satir, dan fakta ringan yang memberi wawasan.", coverage: "Humor edukatif" },
  { slug: "kesehatan-kebugaran", name: "Kesehatan & Kebugaran", icon: "💗", description: "Kesehatan tubuh, nutrisi, olahraga, kebugaran, dan kesejahteraan.", coverage: "Kesehatan" },
  { slug: "konten-buatan-ai", name: "Konten Buatan AI", icon: "🤖", description: "Kecerdasan buatan, kreativitas, teknologi generatif, dan cara kerja AI.", coverage: "AI & teknologi" },
  { slug: "makanan-minuman", name: "Makanan & Minuman", icon: "🍦", description: "Kuliner, nutrisi, sains pangan, resep, dan budaya makanan.", coverage: "Makanan & minuman" },
  { slug: "olahraga", name: "Olahraga", icon: "🏀", description: "Olahraga, kebugaran, ilmu performa, atlet, dan sportivitas.", coverage: "Olahraga" },
  { slug: "perjalanan", name: "Perjalanan", icon: "🧳", description: "Destinasi, geografi, budaya lokal, perjalanan, dan wawasan dunia.", coverage: "Perjalanan" },
  { slug: "seni-kreatif", name: "Seni Kreatif", icon: "🖌️", description: "Seni, desain, ilustrasi, musik, kreativitas, dan proses berkarya.", coverage: "Seni kreatif" },
  { slug: "tarian", name: "Tarian", icon: "🕺", description: "Tari, gerak, budaya, koreografi, dan seni pertunjukan.", coverage: "Tarian" },
];
const workflow = [
  { number: "01", icon: "✳", title: "Pencari Ide", text: "Temukan topik, tren, sumber, dan hook edukatif." },
  { number: "02", icon: "✎", title: "Penulis Narasi", text: "Bangun satu naskah utuh dengan alur dan payoff kuat." },
  { number: "03", icon: "♫", title: "Pencetak Suara", text: "Arahkan emosi, hasilkan VO, dan ukur durasi aktual." },
  { number: "04", icon: "▤", title: "Penghasil Visual", text: "Rancang scene, shot, moodboard, dan gambar." },
  { number: "05", icon: "◈", title: "Pelengkap Visual", text: "Susun BGM, SFX, efek visual, dan master timeline." },
  { number: "06", icon: "▶", title: "Video Compositing", text: "Gabungkan seluruh aset menjadi video final." },
];

function Brand({ onClick }: { onClick: () => void }) {
  return <button className="brand" onClick={onClick} aria-label="Share Apa Aja Studio, kembali ke Beranda">
    <span className="brand-mark">S</span><span className="brand-copy"><strong>SHARE APA AJA STUDIO</strong><small>EDUCATION & MOTIVATION STUDIO</small></span>
  </button>;
}

function CanvaOAuthDiagnostic() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("canva") !== "error") return null;

  const reason = params.get("reason") || "unknown";
  const stage = params.get("stage") || "unknown";
  const http = params.get("http");
  const messages: Record<string, { title: string; detail: string; next: string }> = {
    access_denied: { title: "Izin Canva belum diberikan", detail: "Canva menolak atau proses izin dibatalkan.", next: "Coba hubungkan kembali dan setujui izin yang diminta." },
    invalid_client: { title: "Client ID Canva tidak cocok", detail: "Canva tidak mengenali konfigurasi aplikasi OAuth.", next: "Periksa Client ID dan Client Secret REST API di Cloudflare Pages Preview." },
    invalid_scope: { title: "Scope Canva belum sesuai", detail: "Izin asset:write atau profile:read mungkin belum diaktifkan pada aplikasi Canva.", next: "Periksa scope aplikasi di Canva Developer Portal." },
    unauthorized_client: { title: "Aplikasi Canva belum diizinkan", detail: "Canva tidak mengizinkan aplikasi menggunakan alur OAuth ini.", next: "Periksa konfigurasi tipe aplikasi dan OAuth di Canva Developer Portal." },
    invalid_grant: { title: "Kode otorisasi sudah tidak berlaku", detail: "Kode OAuth mungkin kedaluwarsa, sudah digunakan, atau tidak cocok dengan PKCE.", next: "Mulai ulang proses Hubungkan Canva dari website." },
    authorization_response_incomplete: { title: "Balasan otorisasi tidak lengkap", detail: "Callback tidak menerima kode otorisasi dan state yang diperlukan.", next: "Periksa URL redirect dan konfigurasi OAuth Canva." },
    pkce_cookie_missing: { title: "Cookie keamanan OAuth tidak ditemukan", detail: "Browser tidak mengirim cookie PKCE kembali ke website.", next: "Coba lewat browser Chrome biasa, bukan browser dalam aplikasi, dan izinkan cookie." },
    pkce_cookie_unreadable: { title: "Cookie keamanan OAuth tidak dapat dibaca", detail: "Data sementara PKCE tidak dapat diverifikasi oleh backend.", next: "Mulai ulang koneksi Canva; jika berulang, periksa CANVA_SESSION_SECRET Preview." },
    state_mismatch: { title: "Validasi state OAuth gagal", detail: "Nilai state yang dikembalikan Canva tidak cocok dengan sesi awal.", next: "Mulai ulang koneksi dan pastikan proses dibuka pada domain Preview yang sama." },
    state_expired: { title: "Sesi OAuth kedaluwarsa", detail: "Proses otorisasi melewati batas waktu keamanan.", next: "Tekan Hubungkan Canva dan selesaikan proses tanpa jeda terlalu lama." },
    token_endpoint_unreachable: { title: "Server Canva tidak dapat dijangkau", detail: "Backend gagal menghubungi endpoint token Canva.", next: "Coba lagi beberapa saat lagi." },
    token_response_not_json: { title: "Balasan token Canva tidak terbaca", detail: "Canva mengirim balasan yang bukan JSON.", next: "Periksa kembali status layanan dan konfigurasi OAuth Canva." },
    token_exchange_rejected: { title: "Canva menolak pertukaran token", detail: "Kode otorisasi tidak berhasil ditukar menjadi token akses.", next: "Periksa Client ID, Client Secret, redirect URI, dan scope di Preview." },
    token_payload_incomplete: { title: "Data token Canva tidak lengkap", detail: "Balasan Canva tidak memuat token yang dibutuhkan.", next: "Periksa konfigurasi aplikasi Canva dan coba hubungkan kembali." },
    session_cookie_too_large: { title: "Data sesi Canva melebihi batas cookie", detail: "Otorisasi berhasil dan enkripsi berjalan, tetapi ukuran sesi terlalu besar untuk disimpan dengan aman di browser.", next: "Kirim kode ini. Backend perlu memindahkan penyimpanan token ke server-side storage; jangan mengubah batas cookie atau membagikan token." },
    session_store_missing: { title: "Penyimpanan sesi Preview belum tersedia", detail: "Backend tidak menemukan binding KV untuk menyimpan sesi OAuth Canva.", next: "Pastikan binding CANVA_APP_IMAGES tersedia pada environment Pages Preview." },
    session_store_write_failed: { title: "Sesi Canva gagal disimpan di server", detail: "Otorisasi dan enkripsi berhasil, tetapi Cloudflare KV menolak penyimpanan sesi.", next: "Periksa binding dan status KV pada Pages Preview. Jangan kirim token atau secret Canva." },
    session_encrypt_failed: { title: "Enkripsi sesi Canva gagal", detail: "Backend menerima token Canva, tetapi proses enkripsi AES-GCM gagal sebelum cookie dibuat.", next: "Periksa konfigurasi runtime Preview dan CANVA_SESSION_SECRET tanpa membagikan nilainya." },
    session_secret_missing: { title: "CANVA_SESSION_SECRET tidak terbaca", detail: "Backend tidak menemukan secret sesi saat membuat cookie.", next: "Pastikan CANVA_SESSION_SECRET tersedia pada Cloudflare Pages Preview untuk environment yang sedang diuji." },
    session_cookie_write_failed: { title: "Sesi Canva gagal disimpan", detail: "Penyimpanan sesi gagal karena penyebab yang belum terklasifikasi.", next: "Kirim kode diagnostik ini; jangan kirim token atau secret Canva." },
    provider_error: { title: "Canva menolak permintaan OAuth", detail: "Canva mengembalikan error sebelum proses otorisasi selesai.", next: "Periksa Client ID, redirect URI, dan scope aplikasi Canva." },
  };
  const item = messages[reason] || {
    title: "Koneksi Canva gagal",
    detail: "Backend menerima kegagalan pada proses OAuth.",
    next: "Kirim kode diagnostik ini agar penyebabnya bisa diperiksa lebih lanjut.",
  };

  return <section className="canva-oauth-diagnostic wrap" role="alert" aria-live="assertive">
    <div className="canva-oauth-diagnostic-heading"><strong>Diagnostik Koneksi Canva</strong><span>GAGAL · PREVIEW</span></div>
    <h3>{item.title}</h3>
    <p>{item.detail}</p>
    <p><strong>Langkah berikutnya:</strong> {item.next}</p>
    <div className="canva-oauth-diagnostic-code">
      <span>TAHAP: {stage}</span><span>KODE: {reason}</span>{http && <span>HTTP: {http}</span>}
    </div>
    <small>Kode ini aman dibagikan. Jangan kirim Client Secret, authorization code, atau token Canva.</small>
  </section>;
}

function CanvaHomeConnect({ onStatusChange }: { onStatusChange: (status: CanvaConnectionStatus) => void }) {
  const [status, setStatus] = useState<CanvaConnectionStatus>({ configured: false, connected: false, canGenerate: false, message: "Memeriksa koneksi Canva..." });
  const [busy, setBusy] = useState(false);
  async function refreshStatus() {    try {      const response = await fetch("/api/canva/status", { cache: "no-store" });      const payload = await response.json() as CanvaConnectionStatus;
      setStatus(payload);
      onStatusChange(payload);
    } catch {
      const failedStatus = { configured: false, connected: false, canGenerate: false, message: "Status Canva tidak dapat diperiksa." };
      setStatus(failedStatus);
      onStatusChange(failedStatus);
    }
  }

  useEffect(() => { void refreshStatus(); }, []);

  async function disconnect() {
    setBusy(true);
    try {
      await fetch("/api/canva/disconnect", { method: "POST" });
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  }

  return <section className="home-canva-connect wrap" aria-label="Koneksi Canva">
    <div className="home-canva-copy">
      <span className="eyebrow">PRODUCTION CONNECTION</span>
      <strong>Hubungkan Canva sebelum mulai berkarya</strong>
      <p>{status.message} Koneksi ini akan digunakan saat membuat gambar di Fase 4.</p>
    </div>
    <div className="home-canva-actions">
      <span className={"canva-connection " + (status.connected && status.canGenerate ? "is-connected" : "is-disconnected")}><i />{status.connected ? (status.canGenerate ? "CANVA TERHUBUNG" : "IZIN TERBATAS") : "CANVA BELUM TERHUBUNG"}</span>
      {status.connected
        ? <button className="back-home" onClick={disconnect} disabled={busy}>{busy ? "Memutuskan..." : "Putuskan Koneksi"}</button>
        : <a className={"button-primary home-canva-button" + (!status.configured ? " is-disabled" : "")} href={status.configured ? "/api/canva/connect" : undefined} aria-disabled={!status.configured} onClick={event => { if (!status.configured) event.preventDefault(); }}>{status.configured ? "Connect to Canva ↗" : "Canva belum dikonfigurasi"}</a>}
    </div>
  </section>;
}

function HomePage({ onStart, onLibrary, onCanvaStatusChange, canvaStatus, canvaStatusChecked, showCanvaGate, onCloseCanvaGate }: { onStart: () => void; onLibrary: () => void; onCanvaStatusChange: (status: CanvaConnectionStatus) => void; canvaStatus: CanvaConnectionStatus; canvaStatusChecked: boolean; showCanvaGate: boolean; onCloseCanvaGate: () => void }) {
  return <main className="home-page">
    <header className="home-nav wrap">
      <Brand onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
      <nav aria-label="Navigasi utama">
        <a href="#beranda">Beranda</a><a href="#alur">Cara Kerja</a><a href="#studio">Studio</a>
      </nav>
      <div className="home-nav-actions"><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="nav-cta" onClick={onStart}>Mulai Cari Ide <span>↗</span></button></div>
    </header>

    <CanvaHomeConnect onStatusChange={onCanvaStatusChange} />
    <CanvaOAuthDiagnostic />
    {showCanvaGate && <div className="canva-gate-backdrop" role="presentation" onMouseDown={onCloseCanvaGate}>
      <section className="canva-gate-modal" role="dialog" aria-modal="true" aria-labelledby="canva-gate-title" onMouseDown={event => event.stopPropagation()}>
        <div className="canva-gate-icon">C</div>
        <span className="eyebrow">KONEKSI WAJIB SEBELUM PRODUKSI</span>
        <h2 id="canva-gate-title">Hubungkan Canva terlebih dahulu</h2>
        <p>{!canvaStatusChecked ? "Sedang memeriksa koneksi Canva..." : canvaStatus.message}</p>
        <p className="canva-gate-note">Fase 1 sampai proses visual membutuhkan koneksi Canva dengan izin image generation aktif. Fase 1 tetap terkunci sampai status ini berhasil diverifikasi.</p>
        {canvaStatusChecked && canvaStatus.configured
          ? <a className="button-primary canva-gate-connect" href="/api/canva/connect">{canvaStatus.connected ? "Hubungkan ulang Canva ↗" : "Hubungkan Canva ↗"}</a>
          : <button className="button-primary canva-gate-connect" disabled>{canvaStatusChecked ? "Canva belum dikonfigurasi" : "Memeriksa koneksi..."}</button>}
        <button className="back-home canva-gate-close" onClick={onCloseCanvaGate}>Tutup</button>
      </section>
    </div>}

    <section className="hero wrap" id="beranda">
      <div className="hero-copy">
        <span className="eyebrow"><i /> TIKTOK-FIRST CREATIVE STUDIO</span>
        <p className="hero-brandline">SHARE APA AJA STUDIO <span>— Education & Motivation</span></p>
        <h1>Dari ide sederhana,<br /><em>jadi cerita yang kuat.</em></h1>
        <p className="hero-description">Temukan pengetahuan yang bermakna, ubah menjadi narasi edukasi dan motivasi, lalu siapkan konten yang memberi nilai bagi audiens.</p>
        <div className="hero-actions">
          <button className="button-primary" onClick={onStart}>Mulai Temukan Ide <span>→</span></button>
          <a className="text-link" href="#alur">Kenali alurnya <span>↓</span></a>
        </div>
        <div className="hero-note"><span>✦</span> Ide matang. Cerita terarah. Produksi lebih siap.</div>
      </div>
      <div className="hero-visual" aria-label="Pratinjau alur pra-produksi konten">
        <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
        <div className="studio-preview">
          <div className="preview-head"><span>CREATIVE WORKFLOW</span><b><i /> READY TO PLAN</b></div>
          <div className="preview-canvas">
            <div className="preview-glow" /><div className="preview-play">✦</div>
            <span className="preview-caption">YOUR NEXT STORY STARTS HERE</span><span className="preview-ratio">9:16</span>
          </div>
          <div className="preview-steps"><span><b>01</b> IDEA</span><i /><span><b>02</b> STORY</span><i /><span><b>03</b> VISUAL</span><i /><span><b>04</b> PLAN</span></div>
        </div>
        <div className="float-chip chip-top">✳ Education & motivation</div><div className="float-chip chip-bottom">◈ Production-ready handoff</div>
      </div>
    </section>

    <section className="section workflow-section home-workflow-section" id="studio">
      <div className="wrap" id="alur">
        <div className="section-heading"><span className="eyebrow">ONE CONNECTED WORKSPACE · 6 FASE</span><h2>Enam fase. Satu cerita utuh.</h2><p>Dari penemuan ide hingga video final—setiap tahap meneruskan hasil tahap sebelumnya.</p></div>
        <div className="workflow-grid">{workflow.map((step) => <article className="workflow-card" key={step.number}><div className="workflow-top"><span>{step.icon}</span><small>{step.number}</small></div><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
      </div>
    </section>

    <section className="closing wrap"><div><span className="eyebrow">YOUR NEXT IDEA STARTS HERE</span><h2>Siap mengubah ide<br /><em>menjadi rencana cerita?</em></h2><p>Mulai dari satu topik. Kembangkan menjadi konsep yang siap diproduksi.</p></div><button className="button-primary" onClick={onStart}>Mulai Cari Ide <span>→</span></button></section>
    <footer className="home-footer wrap"><Brand onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} /><span>Think clearly. Tell better stories.</span><small>© {new Date().getFullYear()} Share Apa Aja</small></footer>
  </main>;
}

function IdeaDiscovery({ onHome, onSaveIdea, onContinue, onLibrary, savedIdea }: { onHome: () => void; onSaveIdea: (idea: Idea) => void; onContinue: () => void; onLibrary: () => void; savedIdea: Idea | null }) {
  const [categoryQuery, setCategoryQuery] = useState("");
  const [topicQuery, setTopicQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [newsIdeas, setNewsIdeas] = useState<Idea[]>([]);  const [newsError, setNewsError] = useState("");
  const [newsSourceStatus, setNewsSourceStatus] = useState("");
  const [researchTab, setResearchTab] = useState<"trends" | "articles">("trends");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);  const [lastUpdated, setLastUpdated] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [isAnalyzingIdea, setIsAnalyzingIdea] = useState(false);
  const [analysisError, setAnalysisError] = useState("");
  const [sourceText, setSourceText] = useState("");
  useEffect(() => { setSourceText(""); setAnalysisError(""); }, [savedIdea?.id]);

  const visibleCategories = useMemo(() => {
    const query = categoryQuery.trim().toLocaleLowerCase("id-ID");
    return query ? categories.filter((item) => (item.name + " " + item.description).toLocaleLowerCase("id-ID").includes(query)) : categories;
  }, [categoryQuery]);

  function chooseCategory(category: Category) {
    setSelectedCategory(category);
    setIdeas([]);
    setNewsIdeas([]); setNewsError(""); setNewsSourceStatus("");
    setHasSearched(false);
  }

  async function analyzeSelectedIdea() {
    if (!savedIdea || isAnalyzingIdea || savedIdea.creativeBrief) return;
    setIsAnalyzingIdea(true); setAnalysisError("");
    try {
      const response = await fetch("/api/idea-analyze", { method: "POST", headers: { "content-type": "application/json", "accept": "application/json" }, cache: "no-store", body: JSON.stringify({ idea: { ...savedIdea, evidenceUrl: savedIdea.evidenceUrl || savedIdea.articleUrl || savedIdea.url || savedIdea.link, articleUrl: savedIdea.sourceType === "trend" ? savedIdea.articleUrl || savedIdea.url || savedIdea.link : savedIdea.evidenceUrl || savedIdea.articleUrl || savedIdea.url || savedIdea.link, url: savedIdea.sourceType === "trend" ? savedIdea.articleUrl || savedIdea.url || savedIdea.link : savedIdea.evidenceUrl || savedIdea.articleUrl || savedIdea.url || savedIdea.link, sourceExcerpt: savedIdea.sourceExcerpt || savedIdea.summary, sourcePublisher: savedIdea.source }, sourceText, durationSeconds: 120 }) });
      const responseText = await response.text();
      let payload: { brief?: IdeaBrief; error?: string; research?: { selectedArticleUrlProvided?: boolean; selectedIdeaSourceType?: string; selectedArticleHost?: string; searchResultsCount?: number; sourcesFound?: number; fetchableArticles?: number; sourcesReadCount?: number; failedReads?: number; searchDiagnostics?: string[]; readDiagnostics?: string[]; coreSearchQuery?: string; researchMode?: string; riskReason?: string; requiredIndependentSources?: number } };
      try {
        payload = JSON.parse(responseText);
      } catch {
        const contentType = response.headers.get("content-type") || "tidak diketahui";
        const requestId = response.headers.get("cf-ray") || response.headers.get("x-request-id") || "tidak tersedia";
        const htmlResponse = /^\s*(?:<!doctype\s+html|<html)/i.test(responseText);
        throw new Error(htmlResponse
          ? "Idea Engine menerima halaman HTML, bukan JSON (HTTP " + response.status + "; Content-Type: " + contentType + "; Ray ID: " + requestId + "). Kemungkinan endpoint API tidak terjangkau atau terjadi error di server."
          : "Respons Idea Engine bukan JSON yang valid (HTTP " + response.status + "; Content-Type: " + contentType + "; Ray ID: " + requestId + ").");
      }
      if (!response.ok || !payload.brief) {
        const diagnostics = payload.research;
        const detail = diagnostics ? [
          "Diagnostik: URL artikel " + (diagnostics.selectedArticleUrlProvided ? "tersedia (" + diagnostics.selectedArticleHost + ")" : diagnostics.selectedIdeaSourceType === "trend" ? "tidak disertakan pada ide tren; pencarian topik digunakan" : "tidak terkirim"),
          "hasil pencarian " + (diagnostics.searchResultsCount ?? 0),
          "kandidat " + (diagnostics.sourcesFound ?? 0),
          "artikel berhasil diambil " + (diagnostics.fetchableArticles ?? 0),
          "penerbit independen terbaca " + (diagnostics.sourcesReadCount ?? 0),
          ...(diagnostics.coreSearchQuery ? ["kata kunci inti: " + diagnostics.coreSearchQuery] : []),
          ...(diagnostics.searchDiagnostics || []).slice(0, 10),
          ...(diagnostics.readDiagnostics || []).slice(0, 10)
        ].join(" · ") : "";
        throw new Error([payload.error || "AI belum berhasil menganalisis ide.", detail].filter(Boolean).join("\n"));
      }
      onSaveIdea({ ...savedIdea, creativeBrief: payload.brief, selectedHook: undefined });
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Tidak dapat menghubungi Idea Engine.");
    } finally { setIsAnalyzingIdea(false); }
  }

  async function discover() {
    if (!selectedCategory || isSearching) return;
    setIsSearching(true); setHasSearched(false); setSourceError(""); setNewsError(""); setNewsSourceStatus(""); setIdeas([]); setNewsIdeas([]);
    const focus = topicQuery.trim().toLocaleLowerCase("id-ID");
    const trendTask = fetch(`/api/idea-trends?category=${encodeURIComponent(selectedCategory.slug)}`, { cache: "no-store" })
      .then(async response => { const type = response.headers.get("content-type") || ""; if (!type.includes("application/json")) { const body = (await response.text()).slice(0, 160); throw new Error(`Endpoint tren tidak mengembalikan JSON (HTTP ${response.status}). ${body.startsWith("<") ? "Server mengirim HTML, bukan data API." : ""}`); } const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Sumber tren TikTok sedang tidak tersedia."); return payload; });
    const trendResult = await trendTask.then(value => ({ status: "fulfilled" as const, value })).catch(reason => ({ status: "rejected" as const, reason }));
    const trendContext = trendResult.status === "fulfilled"
      ? (trendResult.value.ideas || []).filter((item: any) => item.score >= Number(trendResult.value.fallbackThreshold || 60))
          .filter((item: any) => !focus || (item.title + " " + item.hook + " " + item.summary + " " + item.hashtag + " " + item.trendDescription + " " + (item.sampleCaptions || []).join(" ")).toLocaleLowerCase("id-ID").includes(focus))
          .slice(0, 3).map((item: any) => ({ hashtag: item.hashtag || "", description: String(item.trendDescription || "").slice(0,350), sampleCaptions: (item.sampleCaptions || []).slice(0,2).map((caption: string) => String(caption).slice(0,120)), categoryLabel: item.categoryLabel || selectedCategory.name }))
      : [];
    const trendParam = trendContext.length ? "&trend=" + encodeURIComponent(JSON.stringify(trendContext)) : "";
    const newsTask = fetch(`/api/idea-news?category=${encodeURIComponent(selectedCategory.slug)}${trendParam}`, { cache: "no-store" })
      .then(async response => { const type = response.headers.get("content-type") || ""; if (!type.includes("application/json")) { const body = (await response.text()).slice(0, 160); throw new Error(`Endpoint berita tidak mengembalikan JSON (HTTP ${response.status}). ${body.startsWith("<") ? "Server mengirim HTML, bukan data API." : ""}`); } const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Sumber berita sedang tidak tersedia."); return payload; });
    const [newsResult] = await Promise.allSettled([newsTask]);
    if (trendResult.status === "fulfilled") {
      const payload = trendResult.value;
      const acceptedThreshold = Number(payload.fallbackThreshold || 60);
      const matchingIdeas = (payload.ideas || []).filter((item: any) => item.score >= acceptedThreshold)
        .filter((item: any) => !focus || (item.title + " " + item.hook + " " + item.summary + " " + item.hashtag + " " + item.trendDescription + " " + (item.sampleCaptions || []).join(" ")).toLocaleLowerCase("id-ID").includes(focus))
        .slice(0, 5).map((item: any) => ({ ...item, sourceType: "trend" as const,
          reason: "Peringkat #" + item.rank + " · " + Number(item.posts || 0).toLocaleString("id-ID") + " unggahan · " + Number(item.views || 0).toLocaleString("id-ID") + " tayangan · periode " + item.trendPeriod + (item.trendLevel === "Tren Berkembang" ? " · Tren Berkembang" : "") }));
      setIdeas(matchingIdeas);
      setLastUpdated("snapshot " + (payload.sourceSnapshot || "sumber") + " · data tren " + (payload.trendDataAsOf || "terbaru") + (payload.fallbackUsed ? " · fallback sinonim/skor aktif" : ""));
      if (!matchingIdeas.length) setSourceError("Belum ada hashtag TokConnect yang relevan dengan kategori dan kata kunci pilihan. Coba hapus kata kunci pencarian atau pilih kategori lain.");
    } else setSourceError(trendResult.reason instanceof Error ? trendResult.reason.message : "Data tren TikTok tidak dapat diakses.");
    if (newsResult.status === "fulfilled") {
      const payload = newsResult.value;
      const succeeded = Array.isArray(payload.sourcesSucceeded) ? payload.sourcesSucceeded : [];
      const failed = Array.isArray(payload.failedSources) ? payload.failedSources : [];
      const apiStatus = Array.isArray(payload.apiSources) ? payload.apiSources.join(" · ") : "";
      setNewsSourceStatus(`${succeeded.length} feed menghasilkan artikel dari ${payload.sourcesAttempted || succeeded.length} feed yang diperiksa · ${payload.directoryFeedsDiscovered || 0} kandidat ditemukan dari direktori RSSly/Feeder · ${payload.freshCount || 0} berita ≤48 jam${payload.googleNewsFallbackUsed ? " · Google News RSS fallback digunakan" : ""}${failed.length ? ` · ${failed.length} feed gagal` : ""}${apiStatus ? ` · Status API: ${apiStatus}` : ""}`);
      const articles = (payload.news || []).filter((item: any) => !focus || (item.title + " " + item.summary).toLocaleLowerCase("id-ID").includes(focus))
        .map((item: any, index: number) => ({ id: "news-" + selectedCategory.slug + "-" + index,
          title: item.title, hook: "Apa hal paling penting yang perlu dipahami dari kabar ini?",
          summary: item.summary || "Buka sumber asli untuk membaca konteks lengkap berita ini.", format: "Berita · explainer",
          score: 0, reason: `Relevansi kategori ${item.relevanceScore ?? "terverifikasi"} · sumber ${item.source}.`, category: selectedCategory.name,
          sourceType: "news" as const, source: item.source, sourceUrl: item.sourceUrl, evidenceUrl: item.url || (item as any).link || (item as any).guid, articleUrl: item.url || (item as any).link || (item as any).guid, url: item.url || (item as any).link || (item as any).guid, link: item.url || (item as any).link || (item as any).guid, sourceExcerpt: item.summary,
          publishedAt: item.publishedAt, checkedAt: payload.fetchedAt, freshnessLabel: item.freshnessLabel, ageDays: item.ageDays, publisherScore: item.publisherScore }));
      setNewsIdeas(articles);
      setResearchTab("trends");
      if (!articles.length) setNewsError("Belum ada artikel berita yang cukup relevan dalam 7 hari terakhir. Ide tren tetap dapat dipilih tanpa memaksakan artikel yang tidak terkait.");
    } else { setNewsError(newsResult.reason instanceof Error ? newsResult.reason.message : "Data berita tidak dapat diakses."); setNewsSourceStatus("Status sumber tidak tersedia karena endpoint berita gagal."); }    setHasSearched(true); setIsSearching(false);
  }
  return <div className="workspace-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="back-home" onClick={onHome}>← Beranda</button></div></div></header>
    <main className="wrap discovery-main">      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><strong>01 · Pencari Ide</strong></div>
      <section className="discovery-intro"><div><span className="eyebrow">FASE 1 · PENCARI IDE</span><h1>Mulai dari ide<br /><em>yang punya cerita.</em></h1><p>Pilih kategori konten, tentukan fokus topik, lalu temukan beberapa arah cerita untuk dikembangkan menjadi konten video pendek.</p></div><div className="intro-mark">01<span>IDEA</span></div></section>
      <section className="discovery-panel">
        <div className="panel-heading"><div><span className="eyebrow">STEP 01 / CHOOSE A CATEGORY</span><h2>Pilih kategori konten</h2><p>Mulai dari kategori yang kamu minati. Kamu bisa mencari kategori lewat kolom di bawah.</p></div><span className="panel-count">12 KATEGORI KONTEN</span></div>
        <label className="field-label" htmlFor="category-search">Cari kategori</label>
        <div className="search-field"><span>⌕</span><input id="category-search" value={categoryQuery} onChange={(e) => setCategoryQuery(e.target.value)} placeholder="Contoh: alam, gaya hidup, olahraga..." /><kbd>⌘ K</kbd></div>
        <div className="category-grid">{visibleCategories.map((category) => <button key={category.slug} className={selectedCategory?.slug === category.slug ? "category-card selected" : "category-card"} onClick={() => chooseCategory(category)}><span className="category-icon">{category.icon}</span><strong>{category.name}</strong><small>{category.description}</small><em>{category.coverage}</em></button>)}</div>
        {visibleCategories.length === 0 && <div className="empty-state">Kategori tidak ditemukan. Coba kata kunci lain.</div>}
      </section>

      {selectedCategory && <section className="selection-panel">
        <div className="selection-title"><div><span className="eyebrow">STEP 02 / REFINE YOUR DIRECTION</span><h2>Perjelas arah pencarian</h2><p>Kategori terpilih: <strong>{selectedCategory.name}</strong></p></div><span className="selected-icon">{selectedCategory.icon}</span></div>
        <label className="field-label" htmlFor="topic-query">Topik khusus <span>Opsional</span></label>
        <div className="search-field topic-field"><span>✳</span><input id="topic-query" value={topicQuery} onChange={(e) => setTopicQuery(e.target.value)} placeholder="Contoh: fakta luar angkasa, sejarah sepak bola..." /><button onClick={() => setTopicQuery("")} disabled={!topicQuery}>Bersihkan</button></div>
        <div className="discovery-action"><span>Fokus: {selectedCategory.name} · Tren TikTok terverifikasi + berita multi-sumber</span><button className="button-primary" onClick={discover} disabled={isSearching}>{isSearching ? "Mencari tren TikTok & berita multi-sumber..." : "Cari Ide ↗"}</button></div>
      </section>}

      {isSearching && <div className="search-state"><span className="spinner" /> Mengambil data tren TikTok dan artikel dari berbagai penerbit...</div>}
      {hasSearched && <nav className="research-result-tabs" aria-label="Jenis hasil riset"><button type="button" className={researchTab === "trends" ? "active" : ""} onClick={() => setResearchTab("trends")}>Ide Tren ({ideas.length})</button><button type="button" className={researchTab === "articles" ? "active" : ""} onClick={() => setResearchTab("articles")}>Artikel & Referensi ({newsIdeas.length})</button></nav>}
      {hasSearched && researchTab === "trends" && <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">TREND-BASED IDEA DISCOVERY</span><h2>{ideas.length} ide tren ditemukan</h2><p>Hanya tren TikTok Indonesia dengan skor minimal 60/100 yang ditampilkan. Maksimal 5 ide; jumlah mengikuti data valid. {lastUpdated ? `Data diambil: ${lastUpdated}` : ""}</p></div><button className="text-button" onClick={discover}>↻ Refresh</button></div>
        {sourceError && <div className="trend-empty-note" role="status">ⓘ {sourceError}</div>}
        {ideas.map((idea, index) => <article className="idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">IDE 0{index + 1}</span><span className="format-tag">TREND TIKTOK · {idea.hashtag}</span>{idea.strongTrend && <span className="format-tag">🔥 SKOR TREN KUAT</span>}<span className="opportunity-score">{idea.score}/100</span></div><h3>{idea.title}</h3><p className="idea-hook"><strong>Hook</strong>{idea.hook}</p><details className="idea-summary-expand"><summary className="idea-summary">{idea.summary}</summary><p>{idea.summary}</p></details><div className="idea-reason"><span>DATA TREN</span>{idea.source} · {idea.reason} · Diperiksa {idea.checkedAt}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Buka laporan ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Bukti data ↗</a>{idea.contextUrl && <a href={idea.contextUrl} target="_blank" rel="noreferrer">{idea.contextSource || "Referensi pendukung"} ↗</a>}<span>{idea.views?.toLocaleString("id-ID")} tayangan</span><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}

      {hasSearched && researchTab === "articles" && <section className="results-panel news-results-panel"><div className="results-heading"><div><span className="eyebrow">BERITA & IDE TERBARU</span><h2>{newsIdeas.length} artikel & referensi ditemukan</h2><p>Berita pendukung dari Google News RSS dan feed penerbit, dibatasi tujuh hari terakhir. Berita bukan indikator viral TikTok.</p></div><span className="format-tag">MULTI-SUMBER</span></div>{newsSourceStatus && <details className="source-info-details"><summary>Info Sumber · {newsSourceStatus.match(/^\d+ feed/)?.[0] || "detail verifikasi"}</summary><p>{newsSourceStatus}</p></details>}
        {newsError && <div className="empty-state">{newsError}</div>}
        {newsIdeas.map((idea, index) => <article className="idea-card news-idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">{"BERITA "}{String(index + 1).padStart(2,"0")}</span><span className="format-tag">{idea.freshnessLabel || idea.source}</span></div><h3>{idea.title}</h3><details className="idea-summary-expand"><summary className="idea-summary">{idea.summary}</summary><p>{idea.summary}</p></details><div className="idea-reason"><span>{idea.sourceType === "api" ? "SUMBER DATA" : "DITERBITKAN"}</span>{idea.sourceType === "api" ? idea.source : (idea.publishedAt ? new Date(idea.publishedAt).toLocaleString("id-ID") : "Tanggal tidak disediakan sumber")}{idea.sourceType === "api" && idea.trendTopic ? ` · Konteks untuk topik TikTok #${idea.trendTopic} (bukan indikator tren)` : ""} · Diambil {idea.checkedAt ? new Date(idea.checkedAt).toLocaleString("id-ID") : "baru saja"}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Feed sumber ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Baca artikel asli ↗</a><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}
      {savedIdea && <section className="saved-idea-panel"><div className="saved-idea-content"><span className="eyebrow">IDE DIPILIH · PENCARI IDE</span><h2>{savedIdea.title}</h2><p>{savedIdea.summary}</p>
        {!savedIdea.creativeBrief && <><p>Pencari Ide akan meneliti sumber dan memeriksa fakta sesuai tingkat risiko topik, lalu menyiapkan tiga saran hook edukatif. Kamu tidak perlu menulis naskah di tahap ini.</p><details className="optional-source-details"><summary>Tambah materi sumber tambahan (opsional)</summary><label className="field-label" htmlFor="idea-source-text">Materi tambahan untuk konteks khusus</label><textarea id="idea-source-text" className="idea-source-text" value={sourceText} onChange={(event) => setSourceText(event.target.value)} maxLength={9000} placeholder="Tempel konteks tambahan jika ada. Materi ini hanya menjadi konteks tambahan dan tidak menggantikan sumber utama." /></details><p>Fase 1 hanya melakukan pencarian ide, riset, dan menyiapkan pilihan hook. Penulisan narasi sepenuhnya menjadi tugas Fase 2.</p>{analysisError && <div className="story-ai-error" role="alert">{analysisError}</div>}<div className="saved-idea-actions"><button className="button-primary" onClick={analyzeSelectedIdea} disabled={isAnalyzingIdea}>{isAnalyzingIdea ? "Meneliti sumber & menyusun hook..." : "Buat 3 Saran Hook Edukatif ↗"}</button></div></>}
        {savedIdea.creativeBrief && <div className="idea-brief hook-suggestions">
          <section><span className="eyebrow">PILIH SATU HOOK UNTUK FASE 2</span>{savedIdea.creativeBrief.research.status === "single_source" && <span className="format-tag" role="status">BERDASARKAN 1 SUMBER UTAMA</span>}<p>Tiga pembuka berikut disusun khusus dari ide terpilih. Semuanya harus mengantar audiens pada pemahaman edukatif, bukan sekadar clickbait.</p>
            <div className="hook-choice-list">{savedIdea.creativeBrief.hooks.map((hook,index)=><button type="button" key={index} className={savedIdea.selectedHook?.text===hook.text?"hook-choice selected":"hook-choice"} aria-pressed={savedIdea.selectedHook?.text===hook.text} onClick={()=>onSaveIdea({...savedIdea,selectedHook:hook})}><span className="hook-choice-index">HOOK 0{index+1}{index===savedIdea.creativeBrief!.bestHookIndex?" · REKOMENDASI AI":""}</span><strong>{hook.type}</strong><p>{hook.text}</p><span className="hook-choice-action">{savedIdea.selectedHook?.text===hook.text?"✓ Sudah dipilih":"Pilih hook ini →"}</span></button>)}</div>
            {savedIdea.selectedHook && <p className="selected-hook-note"><strong>Hook terpilih untuk Fase 2:</strong> {savedIdea.selectedHook.text}</p>}
          </section>
          {savedIdea.creativeBrief.warnings.length>0 && <section className="story-ai-warning"><strong>Catatan sumber &amp; verifikasi</strong>{savedIdea.creativeBrief.warnings.map((warning,index)=><p key={index}>{warning}</p>)}</section>}
          <div className="saved-idea-actions"><button className="button-primary" onClick={onContinue} disabled={!savedIdea.selectedHook}>Lanjut ke Penulis Narasi <span>→</span></button><button className="back-home" onClick={()=>onSaveIdea({...savedIdea,creativeBrief:undefined,selectedHook:undefined})}>Riset ulang</button></div>
        </div>}
      </div><span className="saved-check">✓</span></section>}
      <div className="discovery-footnote"><span>ⓘ</span> Sumber tren diperbarui oleh penyedia data secara berkala dan diambil saat pencarian. Indikator yang tersedia berupa peringkat hashtag, jumlah unggahan, dan tayangan TikTok—bukan volume pencarian TikTok Search Insights. Skor 60/100 adalah ambang kualitas internal, bukan probabilitas viral. Jika tidak ada data kategori yang lolos, hasil dibiarkan kosong. Wikipedia tidak digunakan untuk mencari berita dari hashtag atau menentukan tren; ide tren TikTok tetap menjadi sumber utama.</div>
    </main>
  </div>;
}


function ScriptLibrary({ onHome, onOpen }: { onHome: () => void; onOpen: (record: ScriptRecord) => void }) {
  const [records, setRecords] = useState<ScriptRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  async function refresh() {
    setLoading(true); setError("");
    try { setRecords(await listScripts()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Riwayat naskah tidak dapat dibaca."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void refresh(); }, []);
  async function remove(record: ScriptRecord) {
    if (!window.confirm(`Hapus naskah “${record.title}” beserta seluruh versinya dari browser ini?`)) return;
    try { await deleteScript(record.id); setRecords((current) => current.filter((item) => item.id !== record.id)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Naskah gagal dihapus."); }
  }
  return <div className="workspace-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PENYIMPANAN LOKAL</span><button className="back-home" onClick={onHome}>← Beranda</button></div></div></header>
    <main className="wrap library-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><strong>Riwayat Naskah</strong></div>
      <section className="library-intro"><div><span className="eyebrow">MY SCRIPT LIBRARY</span><h1>Semua cerita,<br /><em>tersimpan rapi.</em></h1><p>Naskah yang sudah dibuat dan direvisi tersimpan di browser ini. Buka kembali untuk melanjutkan, atau lihat versi sebelumnya.</p></div><div className="library-count"><strong>{records.length}</strong><span>NASKAH</span></div></section>
      {error && <div className="story-ai-error" role="alert">{error}</div>}
      {loading ? <div className="empty-state">Memuat riwayat naskah...</div> : records.length === 0 ? <div className="library-empty"><span>▤</span><h2>Belum ada naskah tersimpan</h2><p>Setelah kamu membuat naskah dengan Penulis Narasi, naskah akan muncul di sini secara otomatis.</p><button className="button-primary" onClick={onHome}>Mulai dari Beranda →</button></div> : <section className="library-list">{records.map((record) => <article className="library-card" key={record.id}><div className="library-card-top"><span className="eyebrow">{record.idea?.category || "STORY ENGINE"}</span><span className={record.approved ? "library-status approved" : "library-status"}>{record.approved ? "Disetujui" : "Draft"}</span></div><h2>{record.title || record.idea?.title || "Naskah tanpa judul"}</h2><p>{record.idea?.title || "Ide tidak tersedia"}</p><div className="library-meta"><span>{Math.floor(record.durationSeconds / 60) > 0 ? `${Math.floor(record.durationSeconds / 60)}m ${record.durationSeconds % 60}s` : `${record.durationSeconds}s`}</span><span>{record.versions.length} versi</span><span>Diperbarui {new Date(record.updatedAt).toLocaleString("id-ID")}</span></div><div className="library-actions"><button className="button-primary" onClick={() => onOpen(record)}>Buka & lanjutkan →</button><button className="back-home" onClick={() => void remove(record)}>Hapus</button></div></article>)}</section>}
      <p className="library-note">Catatan: riwayat tersimpan hanya pada browser dan perangkat ini. Menghapus data situs/browser dapat menghapus salinan lokal. Fitur sinkronisasi cloud lintas perangkat belum diaktifkan.</p>
    </main>
  </div>;
}

const previewSectionWeights = [10, 20, 40, 15, 15];

type StorySection = { id: string; title?: string; duration: number; script: string; narrative: string; transition: string; subBeats: Array<{ id: string; label: string; duration: number }> };
type StoryDraft = { sections: StorySection[]; totalSeconds: number; title?: string; premise?: string; audiencePromise?: string; warnings?: string[]; isAutoRewritten?: boolean; narrativeStyle?: { modeId: string; modeLabel: string; strategyId: string; strategyLabel: string } };


type NarrativeModeId = "detective_mystery" | "object_pov" | "contrarian" | "raw_slice_of_life";
function randomNarrativeMode(category: string, previous: string): NarrativeModeId {
  const value = category.toLocaleLowerCase("id-ID");
  let pool: NarrativeModeId[] = ["detective_mystery", "object_pov", "contrarian", "raw_slice_of_life"];
  if (/alam|kesehatan|kebugaran|konten buatan ai|perjalanan/.test(value)) pool = ["detective_mystery"];
  else if (/hewan|makanan|minuman|seni kreatif|tarian/.test(value)) pool = ["object_pov"];
  else if (/fesyen|kecantikan|olahraga/.test(value)) pool = ["contrarian"];
  else if (/humor/.test(value)) pool = ["raw_slice_of_life"];
  else if (/gaya hidup/.test(value)) pool = ["contrarian", "raw_slice_of_life"];
  const options = pool.filter((item) => item !== previous);
  const available = options.length ? options : pool;
  return available[Math.floor(Math.random() * available.length)];
}

function buildPreviewDraft(idea: Idea, totalSeconds: number): StoryDraft {  const safeDuration = Math.max(15, Math.min(900, Math.round(totalSeconds || 120)));
  const weights = previewSectionWeights;
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  let elapsed = 0;  const sections = previewSectionWeights.map((weight, index) => {
    const duration = index === previewSectionWeights.length - 1
      ? safeDuration - elapsed
      : Math.max(1, Math.round(safeDuration * weight / totalWeight));    elapsed += duration;
    const subject = idea.title;
    const hook = idea.hook || subject;
    const summary = idea.summary || subject;    const scripts = [
      hook + " Tapi ada satu hal yang sering luput ketika kita membahas " + subject.toLocaleLowerCase("id-ID") + ".",
      "Bayangkan kalau kamu berada di situasi ini. " + summary + " Wajar kalau kita ingin memahami apa yang sebenarnya terjadi dan bagaimana menemukan jawabannya.",
      "Awalnya, semuanya terlihat sederhana. Kita mencoba memahami persoalannya dari satu sisi, lalu menemukan petunjuk berikutnya. Namun, setiap jawaban justru membuka pertanyaan baru. Di sinilah cerita mulai berkembang: apa yang tampak mudah ternyata punya lapisan yang lebih rumit.",
      "Kita mungkin berharap jawabannya sesederhana itu. Kenyataannya, ada bagian yang tidak sesuai dugaan. Jika kita hanya berpegang pada asumsi awal, inti persoalannya justru bisa terlewat.",
      "Pada akhirnya, kita melihat persoalan ini dengan sudut pandang yang berbeda. Bukan sekadar mengingat informasi di awal, tetapi memahami mengapa hal tersebut penting. Dan itulah perubahan yang perlu dibawa pulang dari cerita ini."
    ];
    const narratives = [
      "Mulai dari gambaran paling kuat yang relevan dengan ide, lalu hadirkan pemicu yang mengubah kondisi awal.",
      "Hubungkan persoalan dengan pengalaman atau rasa ingin tahu penonton. Tetapkan satu tujuan cerita yang spesifik.",
      "Kembangkan proses secara bertahap. Setiap upaya harus memberi informasi baru, terasa menjanjikan, lalu menghadirkan komplikasi yang masuk akal.",
      "Tunjukkan momen ketika harapan awal tidak terpenuhi. Perjelas perbedaan antara dugaan dan kenyataan tanpa membuat kejutan palsu.",
      "Berikan penyelesaian atau refleksi yang benar-benar lahir dari konflik. Akhiri dengan gambaran yang kontras terhadap pembukaan."
    ];
    const transitions = [
      "Dari pemicu masalah, bawa penonton memahami mengapa hal ini dekat dengan mereka.",
      "Setelah tujuan jelas, mulai uji upaya pertama dan kembangkan komplikasinya.",
      "Rangkaian upaya mengarah pada satu kenyataan yang mematahkan ekspektasi.",
      "Dari titik terendah, bangun pemahaman baru yang mengubah nilai cerita.",
      "Cerita selesai dengan payoff yang menjawab pertanyaan pembuka."
    ];
    const subBeatCount = Math.max(1, Math.min(6, Math.ceil(duration / 20)));
    const baseSubBeatDuration = Math.floor(duration / subBeatCount);
    const subBeats = Array.from({ length: subBeatCount }, (_, subIndex) => ({ id: "phase-" + (index + 1) + "-sub-" + (subIndex + 1), label: subBeatCount === 1 ? "Alur utama" : ["Pengenalan", "Pengembangan", "Pendalaman", "Komplikasi", "Puncak", "Penghubung"][subIndex], duration: subIndex === subBeatCount - 1 ? duration - baseSubBeatDuration * (subBeatCount - 1) : baseSubBeatDuration }));
    return { id: "phase-" + (index + 1), duration, script: scripts[index], narrative: narratives[index], transition: transitions[index], subBeats };
  });
  return { sections, totalSeconds: safeDuration };
}

function StoryEngine({ idea, initialRecord, onBack, onHome, onLibrary, onVoice }: { idea: Idea; initialRecord: ScriptRecord | null; onBack: () => void; onHome: () => void; onLibrary: () => void; onVoice: (script: string, duration: number, category: string, narrativeStyle: string) => void }) {
  const [duration, setDuration] = useState(initialRecord ? String(initialRecord.durationSeconds) : "120");
  const [targetAudience, setTargetAudience] = useState("Pemula umum di Indonesia");
  const [narrativeModeChoice, setNarrativeModeChoice] = useState("auto");
  const [narrativeStrategyChoice, setNarrativeStrategyChoice] = useState("auto");
  const [lastNarrativeMode, setLastNarrativeMode] = useState(initialRecord?.draft.narrativeStyle?.modeId || "");
  const [customSeconds, setCustomSeconds] = useState(initialRecord?.durationSeconds || 120);
  const [draft, setDraft] = useState<StoryDraft>(() => initialRecord?.draft || buildPreviewDraft(idea, 120));
  const [scriptOverride, setScriptOverride] = useState<string | null>(initialRecord?.scriptOverride ?? null);
  const [recordId] = useState(() => initialRecord?.id || crypto.randomUUID());
  const [createdAt] = useState(() => initialRecord?.createdAt || new Date().toISOString());
  const [versions, setVersions] = useState<ScriptVersion[]>(() => initialRecord?.versions || []);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(initialRecord ? "saved" : "idle");
  const lastVersionSignature = useRef(initialRecord?.versions[initialRecord.versions.length - 1]?.script || "");
  const [isEditing, setIsEditing] = useState(false);
  const [revisionText, setRevisionText] = useState("");
  const [revisionInstruction, setRevisionInstruction] = useState("");
  const [approved, setApproved] = useState(initialRecord?.approved || false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(initialRecord?.aiGenerated || false);
  const [aiError, setAiError] = useState("");
  const fullScript = aiGenerated ? (scriptOverride ?? draft.sections.map((section) => section.script).join("\n\n")) : "";
  useEffect(() => {
    if (!aiGenerated || !fullScript.trim()) return;
    const now = new Date().toISOString();
    let nextVersions = versions;
    if (lastVersionSignature.current !== fullScript) {
      const nextVersion: ScriptVersion = { id: crypto.randomUUID(), label: versions.length ? "Revisi naskah" : "Naskah pertama", script: fullScript, draft, createdAt: now };
      nextVersions = [...versions, nextVersion].slice(-50);
      lastVersionSignature.current = fullScript;
      setVersions(nextVersions);
    }
    const record: ScriptRecord = { id: recordId, title: draft.title || idea.title, idea, draft, scriptOverride, durationSeconds: draft.totalSeconds, approved, aiGenerated, createdAt, updatedAt: now, versions: nextVersions };
    setSaveState("saving");
    void saveScript(record).then(() => setSaveState("saved")).catch(() => setSaveState("error"));
  }, [idea, draft, scriptOverride, approved, aiGenerated, fullScript, recordId, createdAt, versions]);

  function restoreVersion(version: ScriptVersion) {
    setDraft(version.draft as StoryDraft);
    const structuredScript = (version.draft as StoryDraft).sections.map((section) => section.script).join("\n\n");
    setScriptOverride(version.script === structuredScript ? null : version.script);
    setApproved(false);
    setAiGenerated(true);
  }

  async function generateStory() {
    const seconds = duration === "custom" ? customSeconds : Number(duration);
    if (!Number.isFinite(seconds) || seconds < 15 || seconds > 900 || isGenerating) return;
    setIsGenerating(true); setAiError(""); setApproved(false);
    try {
      const response = await fetch("/api/story-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "generate", idea, durationSeconds: seconds, targetAudience, narrativeMode: narrativeModeChoice === "auto" ? randomNarrativeMode(idea.category, lastNarrativeMode) : narrativeModeChoice, narrativeStrategy: narrativeStrategyChoice === "auto" ? "auto" : narrativeStrategyChoice, previousNarrativeMode: lastNarrativeMode }) });
      const payload = await response.json() as { draft?: StoryDraft; error?: string };
      if (!response.ok || !payload.draft) throw new Error(payload.error || "AI belum berhasil membuat naskah. Coba lagi.");
      setDraft(payload.draft); setScriptOverride(null); setAiGenerated(true); setIsEditing(false);
      if (payload.draft.narrativeStyle?.modeId) setLastNarrativeMode(payload.draft.narrativeStyle.modeId);
    } catch (error) { setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi AI Penulis Narasi."); }
    finally { setIsGenerating(false); }
  }
  async function reviseWholeScript() {    if (!revisionInstruction.trim() || isGenerating || !fullScript.trim()) return;
    setIsGenerating(true); setAiError(""); setApproved(false);
    try {
      const response = await fetch("/api/story-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "revise-script", idea, durationSeconds: draft.totalSeconds, targetAudience, currentDraft: draft, currentScript: fullScript, revisionInstruction }) });
      const payload = await response.json() as { script?: string; sections?: StorySection[]; totalSeconds?: number; warnings?: string[]; isAutoRewritten?: boolean; error?: string };      if (!response.ok || !payload.script || !payload.sections || payload.sections.length !== 5) throw new Error(payload.error || "AI belum berhasil merevisi naskah dan struktur fasenya.");
      setDraft((current) => ({ ...current, sections: payload.sections!, totalSeconds: payload.totalSeconds || current.totalSeconds, warnings: payload.warnings || [], isAutoRewritten: payload.isAutoRewritten || false })); setScriptOverride(null); setRevisionInstruction(""); setIsEditing(false);
    } catch (error) { setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi Penulis Narasi."); }
    finally { setIsGenerating(false); }
  }  function startManualEdit() { setRevisionText(fullScript); setIsEditing(true); setRevisionInstruction(""); }
  function saveManualEdit() {
    if (!revisionText.trim()) return;
    setScriptOverride(revisionText.trim()); setDraft((current) => ({ ...current, isAutoRewritten: false })); setApproved(false); setIsEditing(false);
  }  return <div className="workspace-page story-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="back-home" onClick={onBack}>← Kembali ke ide</button></div></div></header>
    <main className="wrap story-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>01 · Pencari Ide</button><span>/</span><strong>02 · Penulis Narasi</strong></div>
      <section className="story-intro story-hero"><div><span className="eyebrow">FASE 2 · PENULIS NARASI</span><h1>Pengetahuan jadi cerita.<br /><em>Mudah dipahami.</em></h1><p>AI mengembangkan ide terpilih menjadi narasi edukasi atau motivasi yang ringan, akurat, relevan, dan membangun. Kerangka storytelling bekerja di balik layar.</p></div><div className="story-duration"><strong>{Math.floor(draft.totalSeconds / 60) > 0 ? Math.floor(draft.totalSeconds / 60) + "m" : draft.totalSeconds + "s"}</strong><span>TARGET</span><small>DURASI NASKAH</small></div></section>
      <section className="story-source-card story-idea-context"><div><span className="eyebrow">IDE TERPILIH DARI PENCARI IDE</span><h2>{idea.title}</h2><p>{idea.summary}</p>{idea.selectedHook && <p className="story-selected-hook"><strong>Hook pembuka pilihanmu:</strong> {idea.selectedHook.text}</p>}<div className="story-source-meta">{idea.sourceType === "news" ? <><span>Berita · {idea.source}</span><span>{idea.publishedAt ? new Date(idea.publishedAt).toLocaleDateString("id-ID") : "Tanggal tidak tersedia"}</span></> : idea.sourceType === "api" ? <><span>Referensi API · {idea.source}</span><span>Materi inspirasi, perlu verifikasi</span></> : <><span>{idea.hashtag || idea.category}</span><span>Skor tren {idea.score}/100</span>{idea.trendPeriod && <span>Data {idea.trendPeriod}</span>}</>}</div></div></section>
      <section className="story-duration-control story-setup-card"><div><label htmlFor="story-duration-input">Target durasi video</label><p>Default 120 detik. Durasi dapat diubah sesuai kebutuhan cerita.</p></div><div className="story-duration-options"><label className="story-audience-field" htmlFor="story-audience-input"><span>Target audiens</span><input id="story-audience-input" type="text" maxLength={160} value={targetAudience} onChange={(event) => setTargetAudience(event.target.value)} placeholder="Contoh: mahasiswa, pekerja kantoran, pemula keuangan" /></label><label className="story-style-field"><span>Gaya narasi</span><select aria-label="Gaya narasi" value={narrativeModeChoice} onChange={(event) => setNarrativeModeChoice(event.target.value)}><option value="auto">Otomatis · Randomizer</option><option value="detective_mystery">Detective / Mystery</option><option value="object_pov">Object POV</option><option value="contrarian">Contrarian</option><option value="raw_slice_of_life">Raw Slice-of-Life</option></select></label><label className="story-style-field"><span>Strategi narasi</span><select aria-label="Strategi narasi" value={narrativeStrategyChoice} onChange={(event) => setNarrativeStrategyChoice(event.target.value)}><option value="auto">Otomatis · sesuai gaya</option><option value="in_media_res">In Media Res</option><option value="trojan_horse">Trojan Horse</option><option value="pov_narrative">POV Narrative</option><option value="contradiction_loop">Contradiction Loop</option></select></label><select id="story-duration-input" value={duration} onChange={(event) => setDuration(event.target.value)}><option value="30">30 detik</option><option value="45">45 detik</option><option value="60">60 detik</option><option value="90">90 detik</option><option value="120">120 detik (default)</option><option value="150">2 menit 30 detik</option><option value="180">3 menit</option><option value="240">4 menit</option><option value="300">5 menit</option><option value="custom">Durasi khusus</option></select>{duration === "custom" && <input aria-label="Durasi khusus dalam detik" type="number" min="15" max="900" value={customSeconds} onChange={(event) => setCustomSeconds(Math.max(15, Math.min(900, Number(event.target.value) || 15)))} />}<button className="button-primary" onClick={generateStory} disabled={isGenerating}>{isGenerating ? "AI sedang menulis..." : aiGenerated ? "Generate ulang naskah ↻" : "Generate naskah dengan AI ✦"}</button></div></section>
      {!aiGenerated && <section className="story-preview-notice"><div><strong>Naskah belum dibuat</strong><p>Pilih Generate naskah dengan AI. Sistem akan menghasilkan satu narasi utuh sesuai durasi, gaya, dan strategi yang kamu pilih. Struktur cerita internal tidak ditampilkan sebagai part.</p></div></section>}
      {aiGenerated && <section className="story-preview-notice story-ai-success"><div><strong>Naskah berhasil dibuat oleh AI</strong><p>Model: Cloudflare Workers AI. Gaya: {draft.narrativeStyle?.modeLabel || "otomatis"} · Strategi: {draft.narrativeStyle?.strategyLabel || "otomatis"}. Naskah disajikan sebagai satu manuskrip utuh dan tetap berupa draft sampai kamu menyetujuinya.</p>{draft.isAutoRewritten && <span className="story-auto-rewrite-badge">✨ Dioptimalkan otomatis · anti-pengulangan &amp; bahasa VO</span>}</div></section>}
      {aiError && <section className="story-ai-error" role="alert"><strong>Penulis Narasi:</strong> {aiError}</section>}
      
      {aiGenerated && draft.warnings && draft.warnings.length > 0 && <section className="story-ai-warning"><strong>Catatan kualitas &amp; verifikasi</strong>{draft.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
      <section className="story-manuscript-panel story-editor-card">
        <div className="story-manuscript-heading"><div><span className="eyebrow">NASKAH EDUKASI · MANUSKRIP UTUH</span><h2>{aiGenerated && draft.title ? draft.title : "Satu cerita utuh"}</h2><p>{aiGenerated ? "Naskah dan revisi tersimpan otomatis di Riwayat Naskah." : "Belum ada naskah. Generate untuk mulai menulis."}</p><small className="save-indicator">{saveState === "saving" ? "◌ Menyimpan..." : saveState === "saved" ? "✓ Tersimpan di browser ini" : saveState === "error" ? "⚠ Gagal menyimpan — periksa ruang penyimpanan browser" : "Menunggu naskah dibuat"}</small></div><button className="back-home" onClick={startManualEdit} disabled={!aiGenerated || isGenerating}>Edit naskah ✎</button></div>
        {isEditing ? <div className="story-revision-editor"><label htmlFor="whole-script-edit">Naskah lengkap</label><textarea id="whole-script-edit" rows={18} value={revisionText} onChange={(event) => setRevisionText(event.target.value)} /><div><button className="back-home" onClick={() => setIsEditing(false)}>Batal</button><button className="button-primary" onClick={saveManualEdit} disabled={!revisionText.trim()}>Simpan perubahan</button></div></div> : aiGenerated ? <div className="story-manuscript-text"><article className="story-script-segment"><div className="story-script-segment-heading"><strong>NASKAH UTUH · VO</strong></div><h3>Narasi Voiceover (VO)</h3>{fullScript.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</article></div> : <div className="empty-state">Naskah AI akan muncul di sini setelah proses generate berhasil.</div>}
        {aiGenerated && <details className="script-version-history"><summary>Riwayat versi ({versions.length})</summary><div className="script-version-list">{[...versions].reverse().map((version, index) => <article className="script-version-item" key={version.id}><div><strong>{version.label}</strong><small>{new Date(version.createdAt).toLocaleString("id-ID")} · Versi {versions.length - index}</small><p>{version.script.slice(0, 180)}{version.script.length > 180 ? "…" : ""}</p></div><button className="back-home" onClick={() => restoreVersion(version)}>Pulihkan versi</button></article>)}</div></details>}
      </section>
      <section className="story-revision-panel story-ai-revision-card"><div><span className="eyebrow">REVISI NASKAH</span><h2>Perkuat keseluruhan cerita</h2><p>Minta AI memperbaiki alur, konflik, emosi, rasa penasaran, atau penutup tanpa menampilkan teknik internal.</p></div><textarea aria-label="Instruksi revisi naskah" rows={3} disabled={!aiGenerated || isGenerating} value={revisionInstruction} onChange={(event) => setRevisionInstruction(event.target.value)} placeholder="Contoh: buat pembukaan lebih mengejutkan, konflik lebih kuat, dan penutup lebih memuaskan." /><button className="button-primary" onClick={reviseWholeScript} disabled={!aiGenerated || isGenerating || revisionInstruction.trim().length < 5}>{isGenerating ? "AI sedang merevisi..." : "Revisi naskah dengan AI ✦"}</button></section>
      <section className="story-engine-footer story-sticky-actions story-approval-dock"><div><span className="eyebrow">REVIEW & APPROVAL</span><h2>{approved ? "Naskah disetujui" : "Tinjau naskah sebelum lanjut"}</h2><p>Status persetujuan ikut tersimpan otomatis di Riwayat Naskah. Persetujuan belum mengirim naskah ke AI berikutnya.</p></div><div className="story-approval-actions"><button className="back-home" onClick={() => setApproved(false)}>Tandai perlu revisi</button><button className="button-primary" onClick={() => setApproved(true)} disabled={!aiGenerated || isGenerating}>Setujui naskah ✓</button><button className="button-primary" onClick={() => onVoice(fullScript, draft.totalSeconds, idea.category, draft.narrativeStyle?.modeLabel || draft.narrativeStyle?.modeId || narrativeModeChoice)} disabled={!aiGenerated || !approved || isGenerating || !Number.isFinite(draft.totalSeconds) || draft.totalSeconds < 15 || draft.totalSeconds > 900}>Lanjut ke Fase 3 · Pencetak Suara →</button></div></section>
      <p className="story-scope-note">Ruang lingkup Penulis Narasi: menulis naskah edukasi dan motivasi berdasarkan ide terpilih saja. Fase berikutnya mengolah suara, visual, storyboard, sinematografi, dan produksi.</p>
    </main>
  </div>;
}



type VoiceScene = { tone?: "hook" | "warning" | "story" | "cta"; recommendedStability?: number; recommendedStyle?: number; sceneId: number; sentenceCount: number; role: string; displayText: string; ttsText: string; voiceName: string; voiceId: string; mainVoiceId: string; mainVoiceName: string; altVoiceId: string; altVoiceName: string; voiceSelection?: "main" | "alternate"; emotion: string; deliveryStyle: string; voice_direction: string; narrativeRole?: string; speakingRate: number; pitch: string; pauseAfterSec: number; needsReview?: boolean; reviewNotes?: string[]; reviewAcknowledged?: boolean; durationMethod?: string; sentenceDirections?: Array<{ sourceText: string; text: string; voice_direction?: string; deliveryStyle?: string; emotion?: string; speakingRate?: number; pitch?: string }>; appliedVoiceSettings?: { stability: number; style: number; similarityBoost: number; speed: number; profile: string }; audioDataUrl?: string; audioDurationSec?: number; sceneDurationSec?: number; storageAssetId?: string; status?: string; errorMessage?: string };
function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return minutes > 0 ? `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}` : `00:${String(remainder).padStart(2, "0")}`;
}
function VoiceEngine({ script, duration, idea, category, narrativeStyle, onBack, onHome, onDirector }: { script: string; duration: number; idea: Idea; category: string; narrativeStyle: string; onBack: () => void; onHome: () => void; onDirector: (script: string, duration: number, audioTimeline: VoiceScene[]) => void }) {
  const [scenes, setScenes] = useState<VoiceScene[]>([]);
  const [activeSceneId, setActiveSceneId] = useState(1);
  const [isDirecting, setIsDirecting] = useState(false);
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [renderingSceneIds, setRenderingSceneIds] = useState<number[]>([]);
  const [approved, setApproved] = useState(false);
  const [error, setError] = useState("");
  const [handoffStatus, setHandoffStatus] = useState("");
  const [batchProgress, setBatchProgress] = useState({ completed: 0, total: 0, failed: 0 });
  const [isStoringAllVo, setIsStoringAllVo] = useState(false);
  const [isLinkingStoredVo, setIsLinkingStoredVo] = useState(false);
  const [ownershipProductionId, setOwnershipProductionId] = useState(() => idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja");
  const [storageProgress, setStorageProgress] = useState({ completed: 0, total: 0, failed: 0 });
  const [batchWaitSeconds, setBatchWaitSeconds] = useState(0);
  const [batchWaitReason, setBatchWaitReason] = useState("");
  const audioGeneratedReady = scenes.length > 0 && scenes.every(scene => Boolean(scene.audioDataUrl));
  const audioStoredReady = audioGeneratedReady && scenes.every(scene => Boolean(scene.storageAssetId));
  const storageRetryNeeded = scenes.some(scene => Boolean(scene.audioDataUrl) && !scene.storageAssetId && Boolean(scene.errorMessage));
  const audioReady = audioGeneratedReady && audioStoredReady;
  const reviewReady = scenes.every(scene => !scene.needsReview || Boolean(scene.reviewAcknowledged));
  const totalAudio = scenes.reduce((sum, scene) => sum + (scene.audioDurationSec || 0), 0);
  const transitionCount = Math.max(0, scenes.length - 1);
  const transitionBuffer = transitionCount * 0.5;
  const closingBuffer = scenes.length > 0 ? 1.0 : 0;
  const estimatedVideoDuration = totalAudio + transitionBuffer + closingBuffer;
  const isBusy = isGeneratingAll || isDirecting || isStoringAllVo || isLinkingStoredVo || renderingSceneIds.length > 0;

  async function persistVoiceScene(scene: VoiceScene, uploadKey: string): Promise<string> {
    if (!scene.audioDataUrl) throw new Error("Data audio VO tidak tersedia di browser.");
    const audioBlob = await (await fetch(scene.audioDataUrl)).blob();
    const productionId = idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja";
    const query = new URLSearchParams({
      productionId,
      assetType: "vo",
      sourcePhase: "3",
      sceneId: String(scene.sceneId),
      filename: `VO_SCENE_${String(scene.sceneId).padStart(2, "0")}.mp3`,
      durationMs: String(Math.round((scene.audioDurationSec || 0) * 1000)),
      sourceProvider: "elevenlabs"
    });
    const response = await fetch(`/api/production-assets/upload?${query.toString()}`, {
      method: "POST",
      headers: { "Content-Type": audioBlob.type || "audio/mpeg", "X-Studio-Upload-Key": uploadKey },
      body: audioBlob
    });
    const payload = await response.json() as { stored?: boolean; assetId?: string; error?: string };
    if (!response.ok || !payload.stored || !payload.assetId) throw new Error(payload.error || "VO belum berhasil disimpan ke Supabase Storage.");
    return payload.assetId;
  }

  function changeVoice(sceneId: number, voiceId: string) {
    setApproved(false);
    setScenes(current => current.map(item => {
      if (item.sceneId !== sceneId) return item;
      const isMain = voiceId === item.mainVoiceId;
      const voiceName = isMain ? item.mainVoiceName : item.altVoiceName;
      return { ...item, voiceId, voiceName, voiceSelection: isMain ? "main" : "alternate", audioDataUrl: undefined, audioDurationSec: undefined, sceneDurationSec: undefined, reviewAcknowledged: false, status: "pending", errorMessage: undefined };
    }));
  }

  async function directScenes() {
    if (isDirecting || isGeneratingAll || !script.trim()) return;
    setIsDirecting(true); setError(""); setApproved(false);
    try {      const response = await fetch("/api/audio-director", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ script, ideaTitle: idea.title, category, narrativeStyle }) });
      const payload = await response.json() as { scenes?: VoiceScene[]; error?: string; integrityVerified?: boolean };
      if (!response.ok || !Array.isArray(payload.scenes) || !payload.scenes.length || !payload.integrityVerified) throw new Error(payload.error || "AI Audio Director belum menghasilkan pemecahan scene yang valid.");
      setScenes(payload.scenes.map(scene => ({ ...scene, status: "pending", reviewAcknowledged: false })));
      setActiveSceneId(payload.scenes[0]?.sceneId || 1);
      setBatchProgress({ completed: 0, total: payload.scenes.length, failed: 0 });
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Gagal menganalisis naskah."); }    finally { setIsDirecting(false); }  }

  async function waitWithCountdown(seconds: number, reason: string): Promise<void> {
    const total = Math.max(1, Math.min(180, Math.ceil(seconds)));
    setBatchWaitReason(reason);
    for (let remaining = total; remaining > 0; remaining -= 1) {      setBatchWaitSeconds(remaining);
      await new Promise(resolve => window.setTimeout(resolve, 1000));
    }
    setBatchWaitSeconds(0);
    setBatchWaitReason("");
  }

  function retryDelayFromMessage(message: string): number {
    const match = message.match(/retry in\s+([0-9]+(?:\.[0-9]+)?)s/i);
    return match ? Math.ceil(Number(match[1])) + 2 : 60;
  }

  function syncBrowserDuration(sceneId: number, measuredDuration: number) {
    if (!Number.isFinite(measuredDuration) || measuredDuration <= 0) return;
    const exactDuration = Number(measuredDuration.toFixed(3));
    setScenes(current => current.map(item => item.sceneId === sceneId && item.audioDataUrl && Math.abs((item.audioDurationSec || 0) - exactDuration) > 0.01
      ? { ...item, audioDurationSec: exactDuration, durationMethod: "browser-audio-metadata" }
      : item));
  }

  async function generateOneScene(sceneId: number): Promise<boolean> {
    const scene = scenes.find(item => item.sceneId === sceneId);
    if (!scene) return false;
    setRenderingSceneIds(current => current.includes(sceneId) ? current : [...current, sceneId]);
    setApproved(false);
    setScenes(current => current.map(item => item.sceneId === sceneId ? { ...item, audioDataUrl: undefined, audioDurationSec: undefined, sceneDurationSec: undefined, storageAssetId: undefined, reviewAcknowledged: false, status: "generating", errorMessage: undefined } : item));
    let lastMessage = "";
    try {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch("/api/audio-generate", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ scenes: [{
              sceneId: scene.sceneId, displayText: scene.displayText, role: scene.role, tone: scene.tone, recommendedStability: scene.recommendedStability, recommendedStyle: scene.recommendedStyle, ttsText: scene.ttsText, voiceId: scene.voiceId, voiceName: scene.voiceName,
              pauseAfterSec: scene.pauseAfterSec, emotion: scene.emotion,
              deliveryStyle: scene.deliveryStyle, voice_direction: scene.voice_direction, narrativeRole: scene.narrativeRole,
              speakingRate: scene.speakingRate, pitch: scene.pitch, sentenceDirections: scene.sentenceDirections
            }] })
          });
          const payload = await response.json() as { scenes?: Array<{ sceneId: number; audioDataUrl: string; audioDurationSec: number; sceneDurationSec: number; appliedVoiceSettings?: { stability: number; style: number; similarityBoost: number; speed: number; profile: string } }>; error?: string };
          if (!response.ok || !Array.isArray(payload.scenes) || !payload.scenes.length) {
            throw new Error(payload.error || `ElevenLabs TTS belum berhasil membuat audio untuk Scene ${sceneId}.`);
          }
          const rendered = payload.scenes[0];
          setScenes(current => current.map(item => item.sceneId === sceneId ? { ...item, ...rendered, storageAssetId: undefined, status: "ready", errorMessage: undefined } : item));
          return true;
        } catch (reason) {
          lastMessage = reason instanceof Error ? reason.message : `Gagal membuat audio Scene ${sceneId}.`;
          if (/HTTP 429|RESOURCE_EXHAUSTED|rate limit|retry in/i.test(lastMessage) && attempt < 2) {
            const waitSeconds = retryDelayFromMessage(lastMessage);
            await waitWithCountdown(waitSeconds, `Batas permintaan ElevenLabs tercapai. Scene ${sceneId} akan dicoba ulang otomatis.`);
            continue;
          }
          throw new Error(lastMessage);
        }
      }
      throw new Error(lastMessage || `ElevenLabs TTS gagal membuat Scene ${sceneId} setelah beberapa percobaan.`);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : `Gagal membuat audio Scene ${sceneId}.`;
      setScenes(current => current.map(item => item.sceneId === sceneId ? { ...item, status: "error", errorMessage: message } : item));
      setError(current => [current, message].filter(Boolean).join("\\n"));
      return false;    } finally {
      setRenderingSceneIds(current => current.filter(id => id !== sceneId));
    }
  }

  async function generateAllVo() {
    if (isGeneratingAll || isBusy || !scenes.length) return;    const pendingIds = scenes.filter(scene => !scene.audioDataUrl).map(scene => scene.sceneId);
    if (!pendingIds.length) return;
    setIsGeneratingAll(true); setApproved(false); setError("");
    setBatchProgress({ completed: 0, total: pendingIds.length, failed: 0 });
    let completed = 0;
    let failed = 0;
    try {      for (let index = 0; index < pendingIds.length; index += 1) {
        if (index > 0) {
          await waitWithCountdown(10, "Jeda 10 detik antar-scene VO.");
        }
        const sceneId = pendingIds[index];
        const ok = await generateOneScene(sceneId);
        completed += 1;
        if (!ok) failed += 1;
        setBatchProgress({ completed, total: pendingIds.length, failed });
      }
    } finally {
      setBatchWaitSeconds(0);
      setBatchWaitReason("");
      setIsGeneratingAll(false);
    }
  }
  async function storeAllVo() {
    if (!audioGeneratedReady || isStoringAllVo || isBusy) return;
    const pending = scenes.filter(scene => scene.audioDataUrl && !scene.storageAssetId);
    if (!pending.length) return;
    const uploadKey = window.prompt("Masukkan kunci akses penyimpanan Studio (STUDIO_UPLOAD_PASSWORD Cloudflare Preview):")?.trim();
    if (!uploadKey) return;
    setIsStoringAllVo(true);
    setStorageProgress({ completed: 0, total: pending.length, failed: 0 });
    setError("");
    let completed = 0;
    let failed = 0;
    try {
      for (const scene of pending) {
        try {
          const assetId = await persistVoiceScene(scene, uploadKey);
          setScenes(current => current.map(item => item.sceneId === scene.sceneId
            ? { ...item, storageAssetId: assetId, errorMessage: undefined }
            : item));
        } catch (reason) {
          failed += 1;
          const message = reason instanceof Error ? reason.message : "VO gagal disimpan ke Supabase.";
          setScenes(current => current.map(item => item.sceneId === scene.sceneId
            ? { ...item, errorMessage: message }
            : item));
        }
        completed += 1;
        setStorageProgress({ completed, total: pending.length, failed });
      }
      setHandoffStatus(failed === 0
        ? `Semua ${pending.length} file VO berhasil dikirim ke Supabase Storage.`
        : `${completed - failed} file tersimpan; ${failed} file gagal. Ulangi penyimpanan untuk mengirim file yang gagal saja.`);
    } finally {
      setIsStoringAllVo(false);
    }
  }

  async function linkStoredVoToCanva() {
    if (isLinkingStoredVo || isBusy) return;
    const uploadKey = window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD) untuk menautkan metadata VO:");
    if (!uploadKey?.trim()) return;
    setIsLinkingStoredVo(true);
    setError("");
    setHandoffStatus("");
    try {
      const productionId = ownershipProductionId.trim();
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(productionId)) throw new Error("Production ID tidak valid. Gunakan ID produksi yang sama dengan aset VO di Supabase.");
      const response = await fetch("/api/production-assets/link-canva-ownership", {
        method: "POST",
        headers: { "content-type": "application/json", "X-Studio-Upload-Key": uploadKey.trim() },
        body: JSON.stringify({ productionId })
      });
      const payload = await response.json() as { linked?: boolean; linkedCount?: number; alreadyLinkedCount?: number; totalVoCount?: number; message?: string; error?: string };
      if (!response.ok || !payload.linked) throw new Error(payload.error || "Metadata kepemilikan VO belum berhasil ditautkan.");
      setHandoffStatus(payload.message || `${payload.linkedCount || 0} VO baru ditautkan; total ${payload.totalVoCount || 0} VO terverifikasi untuk Canva.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal menautkan VO ke Canva.");
    } finally {
      setIsLinkingStoredVo(false);
    }
  }

  function approveVo() {
    if (!audioReady || !reviewReady || isBusy) return;
    setApproved(true);
    setError("");
  }

  function continueToDirector() {
    if (!approved || !audioReady) return;
    const timeline = scenes.map((scene, index) => ({
      ...scene,
      sceneDurationSec: Number(((scene.audioDurationSec || 0) + (index === scenes.length - 1 ? closingBuffer : 0.5)).toFixed(3))
    }));
    const timelineDuration = timeline.reduce((sum, scene) => sum + (scene.sceneDurationSec || 0), 0);
    onDirector(script, Number(timelineDuration.toFixed(3)), timeline);
  }

  return <div className="workspace-page voice-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke Naskah</button><button className="back-home" onClick={onHome}>Beranda</button></div></div></header>
    <main className="wrap voice-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>02 · Penulis Narasi</button><span>/</span><strong>03 · Pencetak Suara</strong></div>
      <section className="voice-intro voice-hero"><div><span className="eyebrow">FASE 3 · AUDIO PRODUCTION</span><h1>Suara memberi tempo.<br /><em>Visual mengikuti.</em></h1><p>Ubah manuskrip menjadi potongan VO yang dinamis. Setiap scene berisi maksimal dua kalimat utuh, arahan emosi, dan audio dengan durasi aktual.</p></div><div className="voice-mark">03<span>AUDIO</span></div></section>
      <section className="voice-source-panel voice-script-context"><div><span className="eyebrow">NASKAH TERKUNCI DARI FASE 2</span><h2>{idea.title}</h2><p>{script.trim().split(/\s+/).filter(Boolean).length} kata · Target awal {duration} detik · Teks asli tidak boleh diubah.</p></div><details><summary>Lihat naskah sumber</summary><p>{script}</p></details></section>
      <section className="voice-action-panel voice-canva-link-panel voice-recovery-card">
        <div><span className="eyebrow">PEMULIHAN ASET CANVA</span><h2>Tautkan VO yang sudah tersimpan</h2><p>Masukkan Production ID yang berisi VO lama di Supabase. Default mengikuti produksi yang sedang dibuka; bisa diganti bila VO tersimpan pada produksi lain. Sistem tidak membuat ulang VO.</p><input aria-label="Production ID VO tersimpan" value={ownershipProductionId} onChange={event => setOwnershipProductionId(event.target.value)} disabled={isBusy} style={{ width: "100%", maxWidth: 420, marginTop: 8, padding: "10px 12px", border: "1px solid #d8d2e2", borderRadius: 8, background: "#fff", color: "inherit" }} /></div>
        <button className="button-primary" onClick={linkStoredVoToCanva} disabled={isBusy}>{isLinkingStoredVo ? "Memverifikasi akun Canva..." : "Tautkan VO tersimpan ke Canva"}</button>
      </section>
      <section className="voice-steps voice-pipeline"><article><b>3A</b><strong>AI Audio Director</strong><span>Pemecahan 1–2 kalimat dan arahan baca per scene.</span></article><article><b>3B</b><strong>ElevenLabs TTS</strong><span>Render scene satu per satu secara otomatis setelah scene sebelumnya selesai.</span></article><article><b>3C</b><strong>Precision Duration</strong><span>Ukur durasi dari data MP3 aktual.</span></article></section>
      <section className="voice-action-panel voice-director-card"><div><span className="eyebrow">STEP 3A · SCENE & DELIVERY PLAN</span><h2>{scenes.length ? scenes.length + " scene siap diperiksa" : "Siapkan arahan suara"}</h2><p>Pemotongan hanya pada titik atau tanda tanya. Tidak memotong klausa, tidak menulis ulang naskah.</p></div><button className="button-primary" onClick={directScenes} disabled={isDirecting || isBusy}>{isDirecting ? "Gemma sedang menganalisis..." : scenes.length ? "Analisis ulang scene ↻" : "Buat pembagian scene ✦"}</button></section>
      {error && <div className="voice-error" role="alert" style={{ whiteSpace: "pre-line" }}>{error}</div>}
      {scenes.length > 0 && <>
        <section className="voice-action-panel voice-tts-panel voice-render-card"><div><span className="eyebrow">STEP 3B · ELEVENLABS TTS</span><h2>Generate seluruh voice-over</h2><p>Satu tombol menjalankan antrean otomatis satu per satu dengan jeda 10 detik antar-scene. Jika ElevenLabs mengirim HTTP 429, sistem mengikuti waktu retry dari server lalu mencoba ulang scene yang sama. Scene yang sudah berhasil tidak dibuat ulang. Model: eleven_multilingual_v2. Peran, arahan scene, dan arahan per kalimat dirangkum menjadi satu profil voice settings per scene; rate diterapkan melalui speed; jeda SSML dimasukkan ke file audio. Multilingual v2 tidak memberi kontrol pitch langsung, sehingga karakter pitch mengikuti Voice ID.</p></div></section>
        <section className="voice-summary voice-metrics"><div><strong>{scenes.length}</strong><span>SCENE</span></div><div><strong>{scenes.filter(scene => Boolean(scene.storageAssetId)).length}/{scenes.length}</strong><span>TERSIMPAN</span></div><div><strong>{totalAudio.toFixed(2)}s</strong><span>DURASI VO</span></div></section>
        <section className="voice-batch-actions voice-sticky-actions voice-control-dock">
          <button className="button-primary" onClick={generateAllVo} disabled={isBusy || audioGeneratedReady}>{isGeneratingAll ? "Sedang generate semua VO..." : audioGeneratedReady ? "Semua VO berhasil dibuat ✓" : scenes.some(scene => scene.audioDataUrl) ? "Lanjutkan Generate VO yang belum selesai" : "Generate Semua VO ♫"}</button>
          {audioGeneratedReady && <div className="voice-storage-batch">
            <div><strong>{audioStoredReady ? "Semua VO sudah tersimpan di Supabase" : "Semua VO selesai dibuat · Siap dikirim sekaligus"}</strong><p>{audioStoredReady ? "Seluruh file VO dan metadata sudah tersimpan." : "Satu klik akan mengirim semua file VO dari seluruh scene. Audio tidak akan di-generate ulang."}</p></div>
            <button className="button-primary" onClick={storeAllVo} disabled={isBusy || audioStoredReady}>{isStoringAllVo ? "Mengirim semua VO..." : audioStoredReady ? "Semua VO Tersimpan ✓" : storageRetryNeeded ? "Ulangi Simpan VO yang Gagal" : "Simpan Semua VO ke Supabase"}</button>
            {isStoringAllVo && <div className="voice-batch-progress"><div className="voice-batch-progress-copy"><strong>Upload {storageProgress.completed}/{storageProgress.total}</strong><span>{storageProgress.failed} gagal</span></div><progress value={storageProgress.completed} max={Math.max(1, storageProgress.total)} /></div>}
          </div>}
          {isGeneratingAll && <div className="voice-batch-progress"><div className="voice-batch-progress-copy"><strong>Progres {batchProgress.completed}/{batchProgress.total}</strong><span>{batchProgress.failed} gagal</span></div><progress value={batchProgress.completed} max={Math.max(1, batchProgress.total)} /></div>}
          {batchWaitSeconds > 0 && <div className="voice-rate-limit-notice" role="status"><strong>{batchWaitReason}</strong><span>Melanjutkan otomatis dalam {batchWaitSeconds} detik…</span></div>}
        </section>
        <nav className="voice-scene-tabs voice-scene-nav" aria-label="Navigasi adegan">{scenes.map(scene => { const state = scene.storageAssetId ? "stored" : scene.audioDataUrl ? "ready" : scene.status === "error" ? "failed" : "pending"; return <button type="button" key={scene.sceneId} className={activeSceneId === scene.sceneId ? "active" : ""} onClick={() => setActiveSceneId(scene.sceneId)}><i className={state} />Sc {scene.sceneId}</button>; })}</nav>
        <section className="voice-scene-list voice-scene-workspace">{scenes.filter(scene => scene.sceneId === activeSceneId).map(scene => <article className="voice-scene-card" key={scene.sceneId}>
          <header><strong>SCENE {String(scene.sceneId).padStart(2,"0")}</strong><span>{scene.sentenceCount} kalimat</span><span className="voice-emotion">{scene.emotion}</span></header>
          <p className="voice-scene-text">{scene.displayText}</p>
          <div className="voice-compact-row"><strong>{scene.voiceName}</strong><span>· {scene.role || scene.narrativeRole || "scene"}</span><span>· {scene.emotion || "natural"}</span><span>· {scene.speakingRate.toFixed(2)}×</span><details className="voice-settings-drawer"><summary>Atur Suara</summary><div className="voice-settings-content">
            <label className="voice-picker"><span>TOKOH SUARA</span><select value={scene.voiceId} onChange={event => changeVoice(scene.sceneId, event.target.value)} disabled={isBusy || approved}><option value={scene.mainVoiceId}>{scene.mainVoiceName} · Utama</option><option value={scene.altVoiceId}>{scene.altVoiceName} · Alternatif</option></select></label>
            <div className="voice-delivery"><span>PERAN: {scene.role || scene.narrativeRole || "scene"}</span><span>ARAHAN: {scene.voice_direction}</span><span>GAYA: {scene.deliveryStyle}</span><span>RATE: {scene.speakingRate.toFixed(2)}×</span><span>PITCH: mengikuti karakter Voice ID (tanpa kontrol langsung)</span>{scene.appliedVoiceSettings && <span>VOICE SETTINGS: {scene.appliedVoiceSettings.profile} · stability {scene.appliedVoiceSettings.stability.toFixed(2)} · style {scene.appliedVoiceSettings.style.toFixed(2)} · speed {scene.appliedVoiceSettings.speed.toFixed(2)}</span>}<span>VOICE: {scene.voiceName}</span><span>JEDA: {scene.pauseAfterSec.toFixed(2)}s</span></div>
            <details className="voice-json-details"><summary>Lihat JSON lengkap untuk ElevenLabs TTS</summary><pre>{JSON.stringify({ ...scene, audioDataUrl: undefined }, null, 2)}</pre></details>
          </div></details></div>
          {scene.needsReview && <><div className="voice-error">Perlu pemeriksaan fonetik: {(scene.reviewNotes || []).join(" · ") || "Dengarkan hasil audio untuk memastikan pelafalan istilah."}</div><label className="voice-review-ack"><input type="checkbox" checked={Boolean(scene.reviewAcknowledged)} onChange={event => { setApproved(false); setScenes(current => current.map(item => item.sceneId === scene.sceneId ? { ...item, reviewAcknowledged: event.target.checked } : item)); }} disabled={!scene.audioDataUrl || isBusy || approved} /><span>Saya sudah mendengarkan dan memeriksa pelafalan scene ini.</span></label></>}
          {scene.audioDataUrl && <><audio controls preload="metadata" src={scene.audioDataUrl} onLoadedMetadata={event => syncBrowserDuration(scene.sceneId, event.currentTarget.duration)} /><small>Durasi aktual {scene.audioDurationSec?.toFixed(2)} detik · {scene.storageAssetId ? "✓ Tersimpan di Supabase" : scene.errorMessage ? "Gagal disimpan · lihat catatan status" : "Menunggu pengiriman batch ke Supabase"}</small>{scene.errorMessage && !scene.storageAssetId && <div className="voice-scene-error-detail"><strong>Upload Supabase:</strong><span>{scene.errorMessage}</span></div>}<button className="back-home voice-revision-button" onClick={() => generateOneScene(scene.sceneId)} disabled={isBusy || approved}>↻ Revisi VO Scene {String(scene.sceneId).padStart(2,"0")}</button></>}
          {!scene.audioDataUrl && <small className="voice-pending">{scene.status === "generating" ? "Sedang membuat audio..." : scene.status === "error" ? "Generate VO scene ini gagal." : "Menunggu Generate Semua VO..."}</small>}
        </article>)}</section>
        {handoffStatus && <div className="director-handoff-note" role="status">{handoffStatus}</div>}
        {audioReady && <section className="voice-handoff voice-approval-card">
          {!approved ? <><strong>Semua VO berhasil dibuat · Siap didengarkan dan disetujui</strong><p>Dengarkan setiap scene. Jika ada catatan fonetik, periksa audio lalu centang konfirmasi pada scene tersebut. {reviewReady ? "Semua catatan sudah ditinjau." : "Persetujuan terkunci sampai semua catatan fonetik ditinjau."} Jika ada yang kurang cocok, gunakan tombol Revisi VO.</p><button className="button-primary" onClick={approveVo} disabled={isBusy || !reviewReady}>Setujui Semua VO ✓</button></> :
          <><strong>Rangkuman Durasi Video · VO disetujui</strong><div className="voice-duration-breakdown"><div><span>Total durasi VO</span><strong>{formatDuration(totalAudio)}</strong></div><div><span>Jumlah scene</span><strong>{scenes.length}</strong></div><div><span>Buffer perpindahan ({transitionCount} × 0,5 detik)</span><strong>+{transitionBuffer.toFixed(2)} detik</strong></div><div><span>Buffer penutup</span><strong>+1,00 detik</strong></div><div className="voice-duration-total"><span>Estimasi total durasi video</span><strong>{formatDuration(estimatedVideoDuration)} <small>({estimatedVideoDuration.toFixed(2)} detik)</small></strong></div></div><p>Estimasi dihitung dari durasi MP3 aktual, buffer 0,5 detik pada setiap perpindahan scene, dan 1 detik untuk penutup.</p><button className="back-home" onClick={() => setApproved(false)}>Kembali untuk revisi VO</button><button className="button-primary" onClick={continueToDirector}>Lanjut ke Fase 4 · AI Director →</button></>}
        </section>}
      </>}
      <p className="voice-note">TTS menggunakan secret ELEVENLABS_API_KEY pada Cloudflare Pages Preview. Setelah semua VO selesai di-generate, gunakan satu tombol untuk mengirim seluruh file ke private Supabase Storage. Jika sebagian gagal, tombol yang sama hanya mengirim ulang file yang belum tersimpan tanpa membuat ulang TTS. VO harus tersimpan sebelum bisa disetujui dan diteruskan ke Fase 4. Jangan bagikan service-role key atau token penyimpanan.</p>
    </main>
  </div>;
}

type VisualShot = {
  shotId: string;
  durationSec: number;
  cameraMovement: string;
  composition: string;
  lighting: string;
  imagePrompt: string;
  videoPrompt: string;
  negativePrompt: string;
  imageJobId?: string;
  imageUrl?: string;
  canvaAssetId?: string;
  storageAssetId?: string;
  imageStatus?: "ready" | "generating" | "error";
  imageError?: string;
  imageSource?: "canva" | "manual_upload";
};
type CanvaConnectionStatus = { configured: boolean; connected: boolean; canGenerate: boolean; message: string };type VisualMoodBoard = {
  aspectRatio: "9:16";
  colorPalette: string;
  lightingStyle: string;
  visualConsistencyRule: string;
  categoryDirection: string;
  narrativeStyleDirection: string;
};type VisualScene = {
  sceneId: number;
  displayText: string;
  totalSceneDurationSec: number;
  emotion: string;
  role: string;
  status: "pending" | "generating" | "ready" | "error";
  transitionToNext?: { type: string; durationSec: number };  shots?: VisualShot[];
  errorMessage?: string;
};
type VisualProject = {
  projectId: string;
  category: string;
  narrativeStyle: string;
  ideaTitle: string;
  visualMoodBoard: VisualMoodBoard;
  scenes: VisualScene[];
};
type Phase5Cue = { effectId:string; name:string; sceneId:number|null; shotId:string|null; startSec:number; endSec:number; durationSec:number; volume:number; intensity:number; reason:string };
type Phase5LibraryAsset = { id:string; category:"sfx"|"bgm"|"vfx"; slug:string; title:string; tags:string[]; mimeType:string; durationMs:number; fileSizeBytes:number; defaultGain:number; metadata:Record<string,unknown>; signedUrl:string; expiresAt:string };
type Phase5Blueprint = { schema:string; schemaVersion:string; projectId:string; summary:string; timelineEndSec:number; bgm:Phase5Cue[]; sfx:Phase5Cue[]; visualEffects:Phase5Cue[]; reviewNotes:string[]; catalogNotice:string; validation:{inputScenes:number;inputShots:number;acceptedCueCount:number;rejectedUnknownEffectNames:boolean} };
function DirectorEngine({ script, idea, audioTimeline, category, narrativeStyle, onBack, onHome }: {
  script: string;
  idea: Idea;  audioTimeline?: VoiceScene[];
  category: string;
  narrativeStyle: string;
  onBack: () => void;
  onHome: () => void;
}) {
  const [project, setProject] = useState<VisualProject | null>(null);
  const [projectRestored, setProjectRestored] = useState(false);
  const directorWorkspaceKey = "director:" + idea.id;
  useEffect(() => {
    let active = true;
    void loadWorkspace<VisualProject>(directorWorkspaceKey).then(saved => { if (active && saved) setProject(saved); }).catch(() => {}).finally(() => { if (active) setProjectRestored(true); });
    return () => { active = false; };
  }, [directorWorkspaceKey]);
  useEffect(() => {
    if (!projectRestored || !project) return;
    void saveWorkspace(directorWorkspaceKey, project).catch(() => setError("Pemulihan proyek lokal gagal disimpan. Jangan tutup atau muat ulang tab sebelum mencoba lagi."));
  }, [directorWorkspaceKey, project, projectRestored]);
  const [isPreparing, setIsPreparing] = useState(false);
  const [generatingSceneIds, setGeneratingSceneIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [integrity, setIntegrity] = useState(false);
  const [canvaStatus, setCanvaStatus] = useState<CanvaConnectionStatus>({ configured: false, connected: false, canGenerate: false, message: "Memeriksa koneksi Canva..." });
  const [generatingShotIds, setGeneratingShotIds] = useState<string[]>([]);
  const [isBatchGeneratingImages, setIsBatchGeneratingImages] = useState(false);
  const [imageBatchProgress, setImageBatchProgress] = useState({ processed: 0, total: 0, failed: 0 });
  const [isStoringAllImages, setIsStoringAllImages] = useState(false);
  const [manualUploadShotIds, setManualUploadShotIds] = useState<string[]>([]);
  const [imageStorageProgress, setImageStorageProgress] = useState({ processed: 0, total: 0, failed: 0 });
  const [imageHandoffStatus, setImageHandoffStatus] = useState("");
  const [selectedShotId, setSelectedShotId] = useState("");
  const [activeDirectorTab, setActiveDirectorTab] = useState<"visual" | "audio">("visual");
  const [activeSceneId, setActiveSceneId] = useState(1);
  const [visualGuideOpen, setVisualGuideOpen] = useState(false);
  const [phase5Blueprint, setPhase5Blueprint] = useState<Phase5Blueprint | null>(null);
  const [isGeneratingPhase5, setIsGeneratingPhase5] = useState(false);
  const [phase5Error, setPhase5Error] = useState("");
  const [phase5LibraryAssets, setPhase5LibraryAssets] = useState<Phase5LibraryAsset[]>([]);
  const [phase5AssetSelection, setPhase5AssetSelection] = useState<Record<string,string>>({});
  const [phase5StudioUploadKey, setPhase5StudioUploadKey] = useState("");
  const [isLoadingPhase5Library, setIsLoadingPhase5Library] = useState(false);
  const [isRenderingPhase5Mix, setIsRenderingPhase5Mix] = useState(false);
  const [phase5MixStatus, setPhase5MixStatus] = useState("");
  const [phase5MixAssetId, setPhase5MixAssetId] = useState("");
  const [phase5MixDurationMs, setPhase5MixDurationMs] = useState(0);
  const [phase5LibraryUploadFile, setPhase5LibraryUploadFile] = useState<File | null>(null);
  const [phase5LibraryUploadCategory, setPhase5LibraryUploadCategory] = useState<"sfx"|"bgm"|"vfx">("sfx");
  const [phase5LibraryUploadTitle, setPhase5LibraryUploadTitle] = useState("");
  const [phase5LibraryUploadSlug, setPhase5LibraryUploadSlug] = useState("");
  const [phase5LibraryUploadTags, setPhase5LibraryUploadTags] = useState("");
  const [phase5LibraryUploadLicense, setPhase5LibraryUploadLicense] = useState("");
  const [phase5LibraryUploadAiGenerated, setPhase5LibraryUploadAiGenerated] = useState(false);
  const [phase5LibraryUploadDuration, setPhase5LibraryUploadDuration] = useState("0");
  const [phase5LibraryUploadGain, setPhase5LibraryUploadGain] = useState("0.85");
  const [isUploadingPhase5LibraryAsset, setIsUploadingPhase5LibraryAsset] = useState(false);
  const [phase5CueEdits, setPhase5CueEdits] = useState<Record<string, { offsetMs: number; volume: number }>>({});
  const [phase5BgmEdit, setPhase5BgmEdit] = useState({ volume: 0.25, duckingVolume: 0.12 });
  const [phase5SceneGapMs, setPhase5SceneGapMs] = useState(500);
  const [phase5EditorDirty, setPhase5EditorDirty] = useState(true);
  const [phase5PreviewUrl, setPhase5PreviewUrl] = useState<string | null>(null);
  const [phase5RenderedBlob, setPhase5RenderedBlob] = useState<Blob | null>(null);
  const [phase5PreviewDurationMs, setPhase5PreviewDurationMs] = useState(0);
  const [phase5PreviewSceneStarts, setPhase5PreviewSceneStarts] = useState<Array<{ sceneId: number; startMs: number; durationMs: number }>>([]);
  const [isSavingPhase5, setIsSavingPhase5] = useState(false);
  const phase5DirtyRef = useRef(true);
  const phase5MixInvalidatedRef = useRef(false);
  const phase5InvalidatePromiseRef = useRef<Promise<boolean> | null>(null);
  const isGenerating = generatingSceneIds.length > 0;
  const isGeneratingImage = generatingShotIds.length > 0;
  const isVisualBusy = isGeneratingImage || isBatchGeneratingImages || isStoringAllImages || manualUploadShotIds.length > 0;
  const allVisualShots = project?.scenes.flatMap(scene => (scene.shots || []).map(shot => ({ scene, shot }))) || [];
  const allBlueprintsReady = Boolean(project && project.scenes.length > 0 && project.scenes.every(scene => scene.status === "ready" && Boolean(scene.shots?.length)));
  const archivedVisualShotCount = allVisualShots.filter(item => Boolean(item.shot.storageAssetId)).length;
  const generatedVisualShotCount = allVisualShots.filter(item => Boolean(item.shot.imageUrl)).length;
  const archivableVisualShotCount = allVisualShots.filter(item => Boolean(item.shot.imageUrl && item.shot.canvaAssetId && item.shot.imageJobId && !item.shot.storageAssetId)).length;
  const activeScene = project?.scenes.find(scene => scene.sceneId === activeSceneId) || project?.scenes[0] || null;
  const activeSceneShots = activeScene?.shots || [];
  const selectedSceneShot = activeSceneShots.find(shot => shot.shotId === selectedShotId) || activeSceneShots[0] || null;
  const activeVisualShot = activeScene && selectedSceneShot ? { scene: activeScene, shot: selectedSceneShot } : null;
  const voScenesForMixReady = Boolean(audioTimeline?.length && audioTimeline.every(scene => Boolean(scene.audioDataUrl && scene.storageAssetId && (scene.audioDurationSec || 0) > 0)));
  useEffect(() => {
    return () => { if (phase5PreviewUrl) URL.revokeObjectURL(phase5PreviewUrl); };
  }, [phase5PreviewUrl]);

  async function refreshCanvaStatus() {
    try {
      const response = await fetch("/api/canva/status", { cache: "no-store" });
      const payload = await response.json() as CanvaConnectionStatus;
      setCanvaStatus(payload);
    } catch {
      setCanvaStatus({ configured: false, connected: false, canGenerate: false, message: "Status Canva tidak dapat diperiksa." });
    }
  }

  useEffect(() => { void refreshCanvaStatus(); }, []);

  async function disconnectCanva() {
    await fetch("/api/canva/disconnect", { method: "POST" });
    await refreshCanvaStatus();
  }


  async function uploadManualShotImage(sceneId: number, shot: VisualShot, file: File) {
    if (!project || isVisualBusy) return;
    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setImageHandoffStatus("Format gambar harus PNG, JPG, atau WEBP.");
      return;
    }
    if (!file.size || file.size > 25 * 1024 * 1024) {
      setImageHandoffStatus("Ukuran gambar maksimal 25 MB.");
      return;
    }
    const uploadKey = phase5StudioUploadKey || window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD Cloudflare Preview):")?.trim() || "";
    if (!uploadKey) return;
    setPhase5StudioUploadKey(uploadKey);
    setManualUploadShotIds([shot.shotId]);
    setImageHandoffStatus("Mengunggah gambar manual untuk Shot " + shot.shotId + " ke Supabase...");
    try {
      const productionId = idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja";
      const query = new URLSearchParams({
        productionId,
        assetType: "image",
        sourcePhase: "4",
        sceneId: String(sceneId),
        shotId: shot.shotId,
        filename: file.name || ("VISUAL_" + shot.shotId + ".png"),
        sourceProvider: "manual_upload",
        metadata: JSON.stringify({
          projectId: project.projectId,
          ideaTitle: project.ideaTitle,
          visualMoodBoard: project.visualMoodBoard,
          imageSource: "manual_upload",
          shotPrompt: shot.imagePrompt,
          composition: shot.composition,
          lighting: shot.lighting,
          cameraMovement: shot.cameraMovement
        })
      });
      const response = await fetch("/api/production-assets/upload?" + query.toString(), {
        method: "POST",
        headers: { "Content-Type": file.type, "X-Studio-Upload-Key": uploadKey },
        body: file
      });
      const payload = await response.json() as { stored?: boolean; assetId?: string; signedUrl?: string; expiresAt?: string; error?: string };
      if (!response.ok || !payload.stored || !payload.assetId || !payload.signedUrl) {
        if (response.status === 401) setPhase5StudioUploadKey("");
        throw new Error(payload.error || "Upload manual belum berhasil disimpan.");
      }
      setProject(current => current ? {
        ...current,
        scenes: current.scenes.map(scene => scene.sceneId === sceneId
          ? { ...scene, shots: scene.shots?.map(item => item.shotId === shot.shotId
            ? { ...item, imageUrl: payload.signedUrl, storageAssetId: payload.assetId, imageStatus: "ready", imageSource: "manual_upload", imageJobId: undefined, canvaAssetId: undefined, imageError: undefined }
            : item) }
          : scene)
      } : current);
      setImageHandoffStatus("Gambar manual Shot " + shot.shotId + " berhasil diunggah dan langsung tersimpan di Supabase. Tidak memakai kuota Canva." + (payload.expiresAt ? " Pratinjau URL berlaku sampai " + new Date(payload.expiresAt).toLocaleString("id-ID") + "." : ""));
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Upload gambar manual gagal.";
      setImageHandoffStatus(message);
      setProject(current => current ? {
        ...current,
        scenes: current.scenes.map(scene => scene.sceneId === sceneId
          ? { ...scene, shots: scene.shots?.map(item => item.shotId === shot.shotId ? { ...item, imageError: message } : item) }
          : scene)
      } : current);
    } finally {
      setManualUploadShotIds([]);
    }
  }

  async function storeExistingShotImage(sceneId: number, shot: VisualShot): Promise<boolean> {
    if (!project || !shot.imageUrl || !shot.canvaAssetId || !shot.imageJobId || isGeneratingImage) return false;
    setGeneratingShotIds([shot.shotId]);
    setImageHandoffStatus("");
    try {
      const response = await fetch("/api/canva-app/register-image", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productionId: idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja",
          sceneId,
          shotId: shot.shotId,
          jobId: shot.imageJobId,
          assetId: shot.canvaAssetId,
          imageUrl: shot.imageUrl
        })
      });
      const payload = await response.json() as { registered?: boolean; storedInSupabase?: boolean; assetId?: string; error?: string };
      if (!response.ok || !payload.registered || !payload.assetId) throw new Error(payload.error || "Gambar belum berhasil disimpan ke Supabase.");
      setProject(current => current ? {
        ...current,
        scenes: current.scenes.map(scene => scene.sceneId === sceneId
          ? { ...scene, shots: scene.shots?.map(item => item.shotId === shot.shotId ? { ...item, storageAssetId: payload.assetId } : item) }
          : scene)
      } : current);
      setImageHandoffStatus("Salinan gambar " + shot.shotId + " berhasil disimpan ke Supabase Storage.");
      return true;
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Gambar gagal disimpan ke Supabase.";
      setProject(current => current ? { ...current, scenes: current.scenes.map(scene => scene.sceneId === sceneId ? { ...scene, shots: scene.shots?.map(item => item.shotId === shot.shotId ? { ...item, imageError: message } : item) } : scene) } : current);
      setImageHandoffStatus(message);
      return false;
    } finally {
      setGeneratingShotIds([]);
    }
  }

  async function generateShotImage(sceneId: number, shot: VisualShot): Promise<"generated" | "pending" | "failed"> {
    if (!project || !canvaStatus.connected || !canvaStatus.canGenerate || isGeneratingImage) return "failed";
    const scene = project.scenes.find(item => item.sceneId === sceneId);
    if (!scene) return "failed";
    setGeneratingShotIds([shot.shotId]);
    setImageHandoffStatus("");
    let jobId = shot.imageStatus === "generating" ? shot.imageJobId : undefined;
    setProject(current => current ? { ...current, scenes: current.scenes.map(item => item.sceneId === sceneId ? { ...item, shots: item.shots?.map(entry => entry.shotId === shot.shotId ? { ...entry, imageStatus: "generating", imageError: undefined } : entry) } : item) } : current);
    try {
      const mood = project.visualMoodBoard;
      const prompt = [
        "Create one cinematic still image for a short-form educational and motivational video. This is one shot, not a collage, storyboard, contact sheet, or multi-panel layout.",
        "PROJECT VISUAL IDENTITY: " + mood.visualConsistencyRule,
        "COLOR PALETTE: " + mood.colorPalette,
        "LIGHTING STYLE: " + mood.lightingStyle,
        "CATEGORY DIRECTION: " + mood.categoryDirection,        "NARRATIVE STYLE: " + mood.narrativeStyleDirection,
        "SCENE CONTEXT: " + scene.displayText,
        "SHOT COMPOSITION: " + shot.composition,
        "CAMERA DIRECTION: " + shot.cameraMovement,
        "LIGHTING: " + shot.lighting,
        "IMAGE INSTRUCTION: " + shot.imagePrompt,
        "Avoid: " + shot.negativePrompt,
        "Maintain the same character identity, wardrobe, environment, color language, and visual continuity established by the project. No captions, subtitles, typography, logos, or watermarks."
      ].join("\n\n");
      if (!jobId) {
        const response = await fetch("/api/canva/generate", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ prompt, aspectRatio: mood.aspectRatio, assetName: "SAS_" + shot.shotId })
        });
        const started = await response.json() as { jobId?: string; error?: string };
        if (!response.ok || !started.jobId) throw new Error(started.error || "Canva tidak dapat memulai pembuatan gambar.");
        jobId = started.jobId;        setProject(current => current ? { ...current, scenes: current.scenes.map(item => item.sceneId === sceneId ? { ...item, shots: item.shots?.map(entry => entry.shotId === shot.shotId ? { ...entry, imageJobId: jobId, imageStatus: "generating" } : entry) } : item) } : current);
      }
      type CanvaJobResult = { status?: string; imageUrl?: string | null; assetId?: string | null; error?: string | null; errorCode?: string | null };
      let completed: CanvaJobResult | null = null;
      for (let attempt = 0; attempt < 120; attempt++) {
        await new Promise(resolve => window.setTimeout(resolve, 2000));
        const poll = await fetch("/api/canva/generation-status?jobId=" + encodeURIComponent(jobId), { cache: "no-store" });
        const result: CanvaJobResult & { error?: string } = await poll.json();
        if (!poll.ok) throw new Error(result?.error || "Tidak dapat memeriksa hasil Canva.");        completed = result;
        if (completed?.status === "success" && completed.imageUrl) break;
        if (completed?.status === "failed") { jobId = undefined; throw new Error(completed.error || completed.errorCode || "Canva gagal membuat gambar."); }
      }
      if (!completed?.imageUrl || completed.status !== "success") {
        setProject(current => current ? { ...current, scenes: current.scenes.map(item => item.sceneId === sceneId ? { ...item, shots: item.shots?.map(entry => entry.shotId === shot.shotId ? { ...entry, imageJobId: jobId, imageStatus: "generating", imageError: "Canva masih memproses. Tekan Periksa Hasil untuk melanjutkan tanpa membuat job baru." } : entry) } : item) } : current);
        setImageHandoffStatus("Canva masih memproses gambar. Job disimpan; pemeriksaan berikutnya tidak membuat gambar baru dan tidak mengirim permintaan kredit baru.");
        return "pending";
      }
      setProject(current => current ? { ...current, scenes: current.scenes.map(item => item.sceneId === sceneId ? { ...item, shots: item.shots?.map(entry => entry.shotId === shot.shotId ? { ...entry, imageJobId: jobId, imageUrl: completed!.imageUrl || undefined, canvaAssetId: completed!.assetId || undefined, imageStatus: "ready", imageError: undefined } : entry) } : item) } : current);
      setImageHandoffStatus("Gambar " + shot.shotId + " selesai dibuat di Canva. Belum diarsipkan ke Supabase; gunakan tombol Simpan Semua Gambar ke Supabase setelah proses generate selesai.");
      return "generated";
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Gagal membuat gambar Canva.";
      setProject(current => current ? { ...current, scenes: current.scenes.map(item => item.sceneId === sceneId ? { ...item, shots: item.shots?.map(entry => entry.shotId === shot.shotId ? { ...entry, imageJobId: jobId, imageStatus: jobId ? "generating" : "error", imageError: message } : entry) } : item) } : current);
      setImageHandoffStatus(message);
      return "failed";
    } finally {
      setGeneratingShotIds([]);
      void refreshCanvaStatus();
    }
  }

  async function generateAllShotImages() {
    if (!project || !allBlueprintsReady || !canvaStatus.connected || !canvaStatus.canGenerate || isVisualBusy) return;
    const queue = project.scenes.flatMap(scene => (scene.shots || []).map(shot => ({ sceneId: scene.sceneId, shot }))).filter(item => !item.shot.imageUrl);
    if (!queue.length) {
      setImageHandoffStatus(generatedVisualShotCount > 0 ? "Semua gambar yang diperlukan sudah tersedia. Lanjutkan dengan tombol Simpan Semua Gambar ke Supabase." : "Belum ada shot yang perlu dibuat gambarnya.");
      return;
    }
    setIsBatchGeneratingImages(true);
    setImageBatchProgress({ processed: 0, total: queue.length, failed: 0 });
    setImageHandoffStatus("Memulai antrean " + queue.length + " gambar. Setiap shot diproses satu per satu.");
    let processed = 0;
    let failed = 0;
    let pausedForPendingJob = false;
    try {
      for (const item of queue) {
        const result = await generateShotImage(item.sceneId, item.shot);
        processed += 1;
        if (result === "failed") failed += 1;
        setImageBatchProgress({ processed, total: queue.length, failed });
        if (result === "pending") {
          pausedForPendingJob = true;
          break;
        }
      }
      const remaining = queue.length - processed;
      setImageHandoffStatus(pausedForPendingJob
        ? "Antrean dijeda karena Canva masih memproses satu job. Tekan Lanjutkan untuk memeriksa job yang sama, lalu lanjut ke shot berikutnya tanpa membuat job duplikat."
        : failed > 0
          ? processed + " dari " + queue.length + " shot selesai diproses; " + failed + " gagal dibuat. Gambar yang berhasil siap disimpan melalui tombol batch Supabase."
          : remaining === 0
            ? "Semua " + queue.length + " gambar berhasil dibuat. Berikutnya tekan Simpan Semua Gambar ke Supabase."
            : processed + " dari " + queue.length + " shot diproses. Tekan Lanjutkan untuk meneruskan antrean.");
    } finally {
      setIsBatchGeneratingImages(false);
    }
  }

  async function storeAllShotImages() {
    if (!project || !canvaStatus.connected || isVisualBusy) return;
    const queue = project.scenes.flatMap(scene => (scene.shots || []).map(shot => ({ sceneId: scene.sceneId, shot })))
      .filter(item => item.shot.imageUrl && item.shot.canvaAssetId && item.shot.imageJobId && !item.shot.storageAssetId);
    const imagesMissingMetadata = project.scenes.flatMap(scene => (scene.shots || []).map(shot => shot))
      .filter(shot => Boolean(shot.imageUrl) && (!shot.canvaAssetId || !shot.imageJobId)).length;
    if (!queue.length) {
      setImageHandoffStatus(imagesMissingMetadata > 0
        ? imagesMissingMetadata + " gambar belum bisa diarsipkan karena metadata job/asset Canva tidak lengkap. Tidak ada gambar yang dibuat ulang."
        : "Belum ada gambar yang perlu disimpan. Generate gambar terlebih dahulu.");
      return;
    }
    setIsStoringAllImages(true);
    setImageStorageProgress({ processed: 0, total: queue.length, failed: 0 });
    setImageHandoffStatus("Menyimpan " + queue.length + " gambar yang belum tersimpan ke Supabase. Tidak ada proses generate atau penggunaan kredit Canva.");
    let processed = 0;
    let failed = 0;
    try {
      for (const item of queue) {
        const saved = await storeExistingShotImage(item.sceneId, item.shot);
        if (!saved) failed += 1;
        processed += 1;
        setImageStorageProgress({ processed, total: queue.length, failed });
      }
      const notEligible = imagesMissingMetadata > 0 ? " " + imagesMissingMetadata + " gambar perlu diperiksa karena metadata Canva tidak lengkap." : "";
      setImageHandoffStatus(failed === 0
        ? "Berhasil menyimpan " + processed + " gambar ke Supabase Storage." + notEligible
        : (processed - failed) + " gambar tersimpan; " + failed + " gagal. Tekan tombol ini lagi untuk retry gambar yang belum tersimpan." + notEligible);
    } finally {
      setIsStoringAllImages(false);
    }
  }

  function makeProjectId() {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return "sas_" + date + "_" + Math.random().toString(36).slice(2, 8);
  }

  function audioScenesPayload() {
    return (audioTimeline || []).map(scene => ({
      sceneId: scene.sceneId,
      displayText: scene.displayText,
      audioDurationSec: Number(scene.audioDurationSec || 0),
      emotion: scene.emotion,
      role: scene.role
    }));
  }

  async function prepareVisualProject() {
    if (isPreparing || isGenerating || !script.trim()) return;
    setIsPreparing(true);
    setError("");
    setCopyStatus("");
    setIntegrity(false);
    try {
      const audioScenes = audioScenesPayload();
      if (!audioScenes.length || audioScenes.some(scene => !Number.isFinite(scene.audioDurationSec) || scene.audioDurationSec <= 0)) {
        throw new Error("Durasi audio aktual dari Fase 3 belum lengkap. Kembali ke Fase 3 dan pastikan semua scene memiliki audio.");
      }
      const response = await fetch("/api/visual-choreography", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          operation: "prepare",
          projectId: makeProjectId(),
          script,
          category,
          narrativeStyle,
          ideaTitle: idea.title,          audioScenes
        })
      });
      const payload = await response.json() as VisualProject & { error?: string; integrityVerified?: boolean };
      if (!response.ok || !Array.isArray(payload.scenes) || !payload.visualMoodBoard) {
        throw new Error(payload.error || "Persiapan proyek visual gagal.");
      }
      setProject(payload);
      setActiveSceneId(payload.scenes[0]?.sceneId || 1);
      setSelectedShotId(payload.scenes[0]?.shots?.[0]?.shotId || "");
      setActiveDirectorTab("visual");
      setIntegrity(Boolean(payload.integrityVerified));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tidak dapat menyiapkan Fase 4.");
    } finally {
      setIsPreparing(false);
    }
  }
  async function generateScene(sceneId: number) {
    if (!project || isPreparing || isGenerating) return;
    const scene = project.scenes.find(item => item.sceneId === sceneId);
    if (!scene || scene.status === "generating") return;
    setError("");
    setCopyStatus("");
    setGeneratingSceneIds([sceneId]);
    setProject(current => current ? {
      ...current,      scenes: current.scenes.map(item => item.sceneId === sceneId
        ? { ...item, status: "generating", errorMessage: undefined, shots: undefined, transitionToNext: undefined }
        : item)
    } : current);
    try {
      const response = await fetch("/api/visual-choreography", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          operation: "generate-scene",
          projectId: project.projectId,
          script,
          category: project.category,
          narrativeStyle: project.narrativeStyle,
          ideaTitle: project.ideaTitle,
          visualMoodBoard: project.visualMoodBoard,
          audioScenes: project.scenes.map(item => ({
            sceneId: item.sceneId,
            displayText: item.displayText,
            audioDurationSec: item.totalSceneDurationSec,
            emotion: item.emotion,
            role: item.role          })),
          sceneId
        })
      });
      const payload = await response.json() as {
        projectId?: string;
        visualMoodBoard?: VisualMoodBoard;
        scenes?: Array<{
          sceneId: number;
          displayText: string;
          totalSceneDurationSec: number;
          transitionToNext: { type: string; durationSec: number };
          shots: VisualShot[];
        }>;
        integrityVerified?: boolean;
        error?: string;
      };
      if (!response.ok || !payload.scenes?.length || !payload.integrityVerified) {
        throw new Error(payload.error || "Gemma belum menghasilkan blueprint scene yang valid.");
      }
      const generated = payload.scenes[0];
      setProject(current => current ? {
        ...current,
        scenes: current.scenes.map(item => item.sceneId === sceneId
          ? { ...item, status: "ready", shots: generated.shots, transitionToNext: generated.transitionToNext, errorMessage: undefined }
          : item)
      } : current);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Generate blueprint visual gagal.";
      setProject(current => current ? {
        ...current,
        scenes: current.scenes.map(item => item.sceneId === sceneId
          ? { ...item, status: "error", errorMessage: message }
          : item)
      } : current);
      setError(message);
    } finally {
      setGeneratingSceneIds([]);
    }
  }

  async function copyShotJson(scene: VisualScene, shot: VisualShot) {
    if (!project) return;
    const value = {
      schema: "share-apa-aja.visual-shot.v1",
      task: "Generate one vertical cinematic still image for the specified shot.",
      project: {
        projectId: project.projectId,
        ideaTitle: project.ideaTitle,
        category: project.category,
        narrativeStyle: project.narrativeStyle,
        visualIdentity: project.visualMoodBoard,
      },
      scene: {
        sceneId: scene.sceneId,
        displayText: scene.displayText,
        totalSceneDurationSec: scene.totalSceneDurationSec,
        emotion: scene.emotion,
        role: scene.role,
        status: scene.status,
        transitionToNext: scene.transitionToNext || null,
      },
      shot: {
        shotId: shot.shotId,
        durationSec: shot.durationSec,
        cameraMovement: shot.cameraMovement,
        composition: shot.composition,
        lighting: shot.lighting,
        imagePrompt: shot.imagePrompt,
        videoPrompt: shot.videoPrompt,
        negativePrompt: shot.negativePrompt,
        imageStatus: shot.imageStatus || "pending",
        imageSource: shot.imageSource || null,
        storageAssetId: shot.storageAssetId || null,
      },
      renderInstructions: {
        aspectRatio: project.visualMoodBoard.aspectRatio,
        format: "single image, not a collage or storyboard",
        maintainVisualContinuity: project.visualMoodBoard.visualConsistencyRule,
        colorPalette: project.visualMoodBoard.colorPalette,
        lightingStyle: project.visualMoodBoard.lightingStyle,
        categoryDirection: project.visualMoodBoard.categoryDirection,
        narrativeStyleDirection: project.visualMoodBoard.narrativeStyleDirection,
        includeTextOrWatermark: false,
      },
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
      setCopyStatus("JSON lengkap Shot " + shot.shotId + " berhasil disalin.");
    } catch {
      setCopyStatus("Clipboard tidak tersedia. Buka panel JSON Shot " + shot.shotId + " untuk menyalin manual.");
    }
  }

  async function copyPrompt(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(label + " berhasil disalin.");
    } catch {
      setCopyStatus("Clipboard tidak tersedia pada browser ini. Salin teks prompt secara manual.");
    }
  }

  function applyPhase5AutoMatches(blueprint: Phase5Blueprint, catalog: Phase5LibraryAsset[], force = false) {
    if (!project || !audioTimeline?.length || !catalog.length) return;
    const sceneInputs = audioTimeline.map(scene => {
      const visualScene = project.scenes.find(item => item.sceneId === scene.sceneId);
      const visualPrompt = (visualScene?.shots || []).map(shot =>
        [shot.composition, shot.lighting, shot.cameraMovement, shot.imagePrompt].join(" ")
      ).join(" ");
      return {
        sceneId: scene.sceneId,
        narrationText: scene.displayText,
        visualPrompt,
        mood: scene.emotion,
        voDurationMs: Math.round((scene.audioDurationSec || 0) * 1000),
      };
    });
    const matcherLibrary: LibraryAssetItem[] = catalog.map(asset => ({
      id: asset.id,
      category: asset.category,
      slug: asset.slug,
      title: asset.title,
      tags: asset.tags,
      duration_ms: asset.durationMs,
      default_gain: asset.defaultGain,
    }));
    const matches = autoMatchProductionAssets(sceneInputs, matcherLibrary);
    const sceneSfxCursor = new Map<number, number>();
    const sceneVfxUsed = new Set<number>();
    const sceneStarts = new Map<number, number>();
    let cursorMs = 0;
    for (const scene of [...audioTimeline].sort((a, b) => a.sceneId - b.sceneId)) {
      sceneStarts.set(scene.sceneId, cursorMs);
      cursorMs += Math.round((scene.audioDurationSec || 0) * 1000) + phase5SceneGapMs;
    }

    setPhase5AssetSelection(current => {
      const next = { ...current };
      if (matches.bgm && (force || !next["bgm-0"])) next["bgm-0"] = matches.bgm.asset.id;
      blueprint.sfx.forEach((cue, index) => {
        if (cue.sceneId == null) return;
        const localIndex = sceneSfxCursor.get(cue.sceneId) || 0;
        sceneSfxCursor.set(cue.sceneId, localIndex + 1);
        const match = matches.scenes.find(item => item.sceneId === cue.sceneId)?.sfxList[localIndex];
        if (match && (force || !next["sfx-" + index])) next["sfx-" + index] = match.asset.id;
      });
      blueprint.visualEffects.forEach((cue, index) => {
        if (cue.sceneId == null || sceneVfxUsed.has(cue.sceneId)) return;
        sceneVfxUsed.add(cue.sceneId);
        const match = matches.scenes.find(item => item.sceneId === cue.sceneId)?.vfx;
        if (match && (force || !next["vfx-" + index])) next["vfx-" + index] = match.asset.id;
      });
      return next;
    });

    setPhase5CueEdits(current => {
      const next = { ...current };
      const counters = new Map<number, number>();
      blueprint.sfx.forEach((cue, index) => {
        const key = "sfx-" + index;
        if (current[key] && !force) return;
        if (cue.sceneId == null) return;
        const localIndex = counters.get(cue.sceneId) || 0;
        counters.set(cue.sceneId, localIndex + 1);
        const match = matches.scenes.find(item => item.sceneId === cue.sceneId)?.sfxList[localIndex];
        const fallbackOffset = Math.max(0, Math.round(cue.startSec * 1000 - (sceneStarts.get(cue.sceneId) || 0)));
        next[key] = {
          offsetMs: match?.offsetMs ?? fallbackOffset,
          volume: match?.volume ?? Math.max(0, Math.min(1, cue.volume)),
        };
      });
      return next;
    });

    if (matches.bgm && (force || !phase5AssetSelection["bgm-0"])) {
      const matchedAsset = catalog.find(asset => asset.id === matches.bgm?.asset.id);
      setPhase5BgmEdit({
        volume: Math.min(0.6, Math.max(0, matchedAsset?.defaultGain ?? 0.25)),
        duckingVolume: typeof matchedAsset?.metadata.duckingVolume === "number"
          ? Math.min(0.3, Math.max(0, matchedAsset.metadata.duckingVolume))
          : 0.12,
      });
    }
  }

  async function loadPhase5Library(uploadKeyOverride?: string) {
    const uploadKey = uploadKeyOverride || phase5StudioUploadKey || window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD):") || "";
    if (!uploadKey.trim()) return;
    setIsLoadingPhase5Library(true);
    setPhase5Error("");
    try {
      if (phase5Blueprint && !phase5EditorDirty) await markPhase5TimelineDirty("phase5_library_refreshed");
      const response = await fetch("/api/asset-library", {
        headers: { "X-Studio-Upload-Key": uploadKey.trim() },
        cache: "no-store"
      });
      const payload = await response.json() as { assets?: Phase5LibraryAsset[]; error?: string };
      if (!response.ok || !Array.isArray(payload.assets)) throw new Error(payload.error || "Pustaka aset tidak dapat dimuat.");
      setPhase5StudioUploadKey(uploadKey.trim());
      setPhase5LibraryAssets(payload.assets);
      if (phase5Blueprint) applyPhase5AutoMatches(phase5Blueprint, payload.assets);
      setPhase5MixStatus(payload.assets.length
        ? payload.assets.length + " aset pustaka aktif berhasil dimuat."
        : "Pustaka masih kosong. Tambahkan file master SFX/BGM/VFX terlebih dahulu.");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Gagal memuat pustaka aset.");
    } finally {
      setIsLoadingPhase5Library(false);
    }
  }

  async function uploadPhase5LibraryAsset() {
    if (!phase5LibraryUploadFile || !phase5LibraryUploadTitle.trim() || !phase5LibraryUploadSlug.trim() || !phase5LibraryUploadLicense.trim()) {
      setPhase5Error("Pilih file dan lengkapi nama, slug, serta lisensi/sumber aset.");
      return;
    }
    const uploadKey = phase5StudioUploadKey || window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD):") || "";
    if (!uploadKey.trim()) return;
    setIsUploadingPhase5LibraryAsset(true);
    setPhase5Error("");
    try {
      const form = new FormData();
      form.append("file", phase5LibraryUploadFile);
      form.append("category", phase5LibraryUploadCategory);
      form.append("title", phase5LibraryUploadTitle.trim());
      form.append("slug", phase5LibraryUploadSlug.trim());
      form.append("tags", phase5LibraryUploadTags);
      form.append("license", phase5LibraryUploadLicense.trim());
      form.append("aiGenerated", String(phase5LibraryUploadAiGenerated));
      form.append("durationMs", phase5LibraryUploadDuration);
      form.append("defaultGain", phase5LibraryUploadGain);
      const response = await fetch("/api/asset-library/upload", {
        method: "POST",
        headers: { "X-Studio-Upload-Key": uploadKey.trim() },
        body: form
      });
      const payload = await response.json() as { stored?: boolean; assetId?: string; error?: string };
      if (!response.ok || !payload.stored || !payload.assetId) throw new Error(payload.error || "Aset master gagal disimpan.");
      setPhase5StudioUploadKey(uploadKey.trim());
      setPhase5LibraryUploadFile(null);
      setPhase5LibraryUploadTitle("");
      setPhase5LibraryUploadSlug("");
      setPhase5LibraryUploadTags("");
      setPhase5LibraryUploadLicense("");
      setPhase5MixStatus("Aset master berhasil masuk pustaka privat. Memperbarui katalog...");
      await loadPhase5Library(uploadKey.trim());
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Upload aset pustaka gagal.");
    } finally {
      setIsUploadingPhase5LibraryAsset(false);
    }
  }

  async function invalidatePhase5Mix(reason: string): Promise<boolean> {
    const uploadKey = phase5StudioUploadKey || window.prompt("Masukkan kunci akses Studio untuk mengamankan mix lama sebagai stale:") || "";
    if (!uploadKey.trim()) return false;
    const productionId = idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja";
    const response = await fetch("/api/production-assets/invalidate-mix", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Studio-Upload-Key": uploadKey.trim() },
      body: JSON.stringify({ productionId, reason })
    });
    const payload = await response.json() as { success?: boolean; staleCount?: number; error?: string };
    if (!response.ok || !payload.success) throw new Error(payload.error || "Mix lama tidak berhasil diamankan sebagai stale.");
    setPhase5StudioUploadKey(uploadKey.trim());
    setPhase5MixAssetId("");
    setPhase5MixDurationMs(0);
    setPhase5MixStatus(payload.staleCount
      ? payload.staleCount + " derived_mix lama ditandai stale. Wajib render ulang sebelum dikirim ke Canva."
      : "Belum ada derived_mix aktif yang perlu di-invalidasi.");
    return true;
  }

  async function markPhase5TimelineDirty(reason: string) {
    if (phase5MixAssetId && !phase5MixInvalidatedRef.current) {
      if (!phase5InvalidatePromiseRef.current) {
        phase5InvalidatePromiseRef.current = invalidatePhase5Mix(reason).then(invalidated => {
          if (!invalidated) throw new Error("Derived mix lama belum berhasil diamankan sebagai stale.");
          phase5MixInvalidatedRef.current = true;
          return true;
        }).finally(() => {
          phase5InvalidatePromiseRef.current = null;
        });
      }
      await phase5InvalidatePromiseRef.current;
    }
    phase5DirtyRef.current = true;
    setPhase5EditorDirty(true);
    setPhase5RenderedBlob(null);
    setPhase5PreviewDurationMs(0);
    setPhase5PreviewSceneStarts([]);
    setPhase5MixStatus("Timeline berubah. Render ulang preview sebelum menyimpan.");
    setPhase5PreviewUrl(null);
  }

  async function rerunPhase5AutoMatches() {
    if (!phase5Blueprint || !phase5LibraryAssets.length) return;
    try {
      await markPhase5TimelineDirty("phase5_auto_match_rerun");
      applyPhase5AutoMatches(phase5Blueprint, phase5LibraryAssets, true);
      setPhase5MixStatus("Auto-Matching selesai. Periksa hasil pilihan aset dan render preview kembali.");
      setPhase5Error("");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Auto-Matching gagal dijalankan.");
    }
  }
  async function updatePhase5Sfx(key: string, patch: Partial<{ offsetMs: number; volume: number; selectedAssetId: string }>) {
    if (isRenderingPhase5Mix || isSavingPhase5) return;
    try {
      await markPhase5TimelineDirty("phase5_sfx_timeline_changed");
      if (patch.selectedAssetId !== undefined) {
        setPhase5AssetSelection(current => ({ ...current, [key]: patch.selectedAssetId || "" }));
      }
      setPhase5CueEdits(current => ({
        ...current,
        [key]: {
          offsetMs: patch.offsetMs ?? current[key]?.offsetMs ?? 0,
          volume: patch.volume ?? current[key]?.volume ?? 0.8,
        },
      }));
      setPhase5Error("");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Perubahan SFX gagal diterapkan.");
    }
  }

  async function updatePhase5Vfx(key: string, assetId: string) {
    if (isRenderingPhase5Mix || isSavingPhase5) return;
    try {
      await markPhase5TimelineDirty("phase5_vfx_selection_changed");
      setPhase5AssetSelection(current => ({ ...current, [key]: assetId }));
      setPhase5Error("");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Perubahan VFX gagal diterapkan.");
    }
  }

  async function updatePhase5Bgm(patch: { selectedAssetId?: string; volume?: number; duckingVolume?: number }) {
    if (isRenderingPhase5Mix || isSavingPhase5) return;
    try {
      await markPhase5TimelineDirty("phase5_bgm_configuration_changed");
      if (patch.selectedAssetId !== undefined) setPhase5AssetSelection(current => ({ ...current, "bgm-0": patch.selectedAssetId || "" }));
      setPhase5BgmEdit(current => {
        const volume = patch.volume ?? current.volume;
        return {
          volume,
          duckingVolume: Math.min(volume, patch.duckingVolume ?? current.duckingVolume),
        };
      });
      setPhase5Error("");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Perubahan BGM gagal diterapkan.");
    }
  }

  async function updatePhase5SceneGap(value: number) {
    if (isRenderingPhase5Mix || isSavingPhase5) return;
    try {
      await markPhase5TimelineDirty("phase5_scene_gap_changed");
      setPhase5SceneGapMs(Math.max(0, Math.min(2000, Math.round(value))));
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Perubahan jeda scene gagal diterapkan.");
    }
  }

  async function renderPhase5Preview() {
    if (!project || !phase5Blueprint || isRenderingPhase5Mix) return;
    const voScenes = audioTimeline || [];
    if (!voScenes.length || voScenes.some(scene => !scene.audioDataUrl || !scene.storageAssetId || !(scene.audioDurationSec || 0))) {
      setPhase5Error("Preflight gagal: semua VO harus memiliki audio aktual dan sudah tersimpan di Supabase.");
      return;
    }
    const getSelected = (key: string, category: Phase5LibraryAsset["category"]) =>
      phase5LibraryAssets.find(item => item.id === phase5AssetSelection[key] && item.category === category);
    setIsRenderingPhase5Mix(true);
    setPhase5Error("");
    setPhase5MixStatus("Mengunduh VO dan aset terpilih, lalu merender preview di browser...");
    try {
      if (phase5MixAssetId && !phase5MixInvalidatedRef.current) {
        const invalidated = await invalidatePhase5Mix("phase5_preview_regenerated");
        if (!invalidated) throw new Error("Preview dihentikan karena derived_mix lama belum diamankan.");
        phase5MixInvalidatedRef.current = true;
      }
      const voTracks = voScenes.map(scene => ({
        sceneId: scene.sceneId,
        signedUrl: scene.audioDataUrl as string,
        durationMs: Math.round((scene.audioDurationSec || 0) * 1000),
      }));
      const sceneStarts = new Map<number, number>();
      let cursorMs = 0;
      for (const scene of [...voScenes].sort((a, b) => a.sceneId - b.sceneId)) {
        sceneStarts.set(scene.sceneId, cursorMs);
        cursorMs += Math.round((scene.audioDurationSec || 0) * 1000) + phase5SceneGapMs;
      }
      const sfxCues = phase5Blueprint.sfx.flatMap((cue, index) => {
        if (cue.sceneId == null) return [];
        const asset = getSelected("sfx-" + index, "sfx");
        if (!asset) return [];
        if (Date.parse(asset.expiresAt) <= Date.now()) throw new Error("URL SFX sudah kedaluwarsa. Tekan Perbarui Pustaka Aset lalu render preview kembali.");
        const edit = phase5CueEdits["sfx-" + index];
        const sceneStart = sceneStarts.get(cue.sceneId);
        if (sceneStart == null) throw new Error("Cue SFX merujuk scene yang tidak memiliki VO.");
        return [{
          sceneId: cue.sceneId,
          signedUrl: asset.signedUrl,
          offsetMs: Math.max(0, Math.round(edit?.offsetMs ?? cue.startSec * 1000 - sceneStart)),
          volume: Math.max(0, Math.min(1, edit?.volume ?? cue.volume)),
          fadeInMs: 50,
          fadeOutMs: 100,
        }];
      });
      const bgmAsset = phase5Blueprint.bgm.length ? getSelected("bgm-0", "bgm") : undefined;
      if (bgmAsset && Date.parse(bgmAsset.expiresAt) <= Date.now()) throw new Error("URL BGM sudah kedaluwarsa. Tekan Perbarui Pustaka Aset lalu render preview kembali.");
      const bgm = bgmAsset ? {
        signedUrl: bgmAsset.signedUrl,
        volume: Math.max(0, Math.min(0.6, phase5BgmEdit.volume)),
        duckingVolume: Math.max(0, Math.min(phase5BgmEdit.volume, phase5BgmEdit.duckingVolume)),
        fadeInMs: typeof bgmAsset.metadata.fadeInMs === "number" ? bgmAsset.metadata.fadeInMs : 1000,
        fadeOutMs: typeof bgmAsset.metadata.fadeOutMs === "number" ? bgmAsset.metadata.fadeOutMs : 1500,
      } : undefined;
      const rendered = await renderDerivedAudioMix({ voTracks, sfxCues, bgm, sceneGapMs: phase5SceneGapMs });
      const nextUrl = URL.createObjectURL(rendered.wavBlob);
      setPhase5PreviewUrl(nextUrl);
      setPhase5RenderedBlob(rendered.wavBlob);
      setPhase5PreviewDurationMs(rendered.totalDurationMs);
      setPhase5PreviewSceneStarts(rendered.sceneStarts);
      setPhase5EditorDirty(false);
      phase5DirtyRef.current = false;
      setPhase5MixStatus("Preview siap didengarkan (" + (rendered.totalDurationMs / 1000).toFixed(2) + " detik). Periksa hasilnya sebelum menyimpan.");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Audio Mixer gagal merender preview.");
      setPhase5MixStatus("");
    } finally {
      setIsRenderingPhase5Mix(false);
    }
  }

  async function savePhase5ToSupabase() {
    if (!project || !phase5Blueprint || !phase5RenderedBlob || phase5EditorDirty || isSavingPhase5) {
      setPhase5Error("Render preview terbaru terlebih dahulu sebelum menyimpan Fase 5.");
      return;
    }
    const uploadKey = phase5StudioUploadKey || window.prompt("Masukkan kunci akses Studio (STUDIO_UPLOAD_PASSWORD):") || "";
    if (!uploadKey.trim()) return;
    setPhase5StudioUploadKey(uploadKey.trim());
    setIsSavingPhase5(true);
    setPhase5Error("");
    setPhase5MixStatus("Menyimpan referensi aset dan derived_mix ke Supabase...");
    try {
      if (!phase5MixInvalidatedRef.current) {
        const invalidated = await invalidatePhase5Mix("phase5_mix_saved_or_replaced");
        if (!invalidated) throw new Error("Penyimpanan dihentikan karena derived_mix lama belum diamankan.");
        phase5MixInvalidatedRef.current = true;
      }
      const getSelected = (key: string, category: Phase5LibraryAsset["category"]) =>
        phase5LibraryAssets.find(item => item.id === phase5AssetSelection[key] && item.category === category);
      const selectedSfx = phase5Blueprint.sfx.map((cue, index) => ({
        cue, index, asset: getSelected("sfx-" + index, "sfx"),
        edit: phase5CueEdits["sfx-" + index],
      })).filter(item => item.asset && item.cue.sceneId != null);
      const selectedVfx = phase5Blueprint.visualEffects.map((cue, index) => ({
        cue, index, asset: getSelected("vfx-" + index, "vfx"),
      })).filter(item => item.asset && item.cue.sceneId != null);
      const bgmCue = phase5Blueprint.bgm[0];
      const bgmAsset = bgmCue ? getSelected("bgm-0", "bgm") : undefined;
      const sceneStarts = phase5PreviewSceneStarts;
      const originalSceneStarts = new Map<number, number>();
      let originalCursorMs = 0;
      for (const scene of [...(audioTimeline || [])].sort((a, b) => a.sceneId - b.sceneId)) {
        originalSceneStarts.set(scene.sceneId, originalCursorMs);
        originalCursorMs += Math.round((scene.audioDurationSec || 0) * 1000) + 500;
      }
      const actualSceneStarts = new Map<number, number>(sceneStarts.map(item => [item.sceneId, item.startMs] as [number, number]));
      const cueCounters = new Map<string, number>();
      const nextCueIndex = (assetType: string, sceneId: number | null) => {
        const key = assetType + ":" + (sceneId == null ? "production" : String(sceneId));
        const next = (cueCounters.get(key) || 0) + 1;
        cueCounters.set(key, next);
        return next;
      };
      const libraryReferences = [
        ...selectedSfx.map(({ cue, asset, edit }) => ({
          libraryAssetId: asset!.id,
          assetType: "sfx" as const,
          sceneId: cue.sceneId,
          shotId: cue.shotId,
          cueIndex: nextCueIndex("sfx", cue.sceneId),
          metadata: {
            effectId: cue.effectId,
            offsetMs: Math.max(0, Math.round(edit?.offsetMs ?? 0)),
            volume: Math.max(0, Math.min(1, edit?.volume ?? cue.volume)),
            fadeInMs: 50,
            fadeOutMs: 100,
            triggerKeyword: cue.reason,
          },
        })),
        ...(bgmCue && bgmAsset ? [{
          libraryAssetId: bgmAsset.id,
          assetType: "bgm" as const,
          sceneId: null,
          shotId: null,
          cueIndex: 1,
          metadata: {
            effectId: bgmCue.effectId,
            volume: phase5BgmEdit.volume,
            duckingVolume: phase5BgmEdit.duckingVolume,
            loop: true,
            fadeInMs: typeof bgmAsset.metadata.fadeInMs === "number" ? bgmAsset.metadata.fadeInMs : 1000,
            fadeOutMs: typeof bgmAsset.metadata.fadeOutMs === "number" ? bgmAsset.metadata.fadeOutMs : 1500,
          },
        }] : []),
        ...selectedVfx.map(({ cue, asset }) => ({
          libraryAssetId: asset!.id,
          assetType: "vfx" as const,
          sceneId: cue.sceneId,
          shotId: cue.shotId,
          cueIndex: nextCueIndex("vfx", cue.sceneId),
          metadata: {
            effectId: cue.effectId,
            startMs: Math.max(0, Math.round((actualSceneStarts.get(cue.sceneId!) || 0) + cue.startSec * 1000 - (originalSceneStarts.get(cue.sceneId!) || 0))),
            durationMs: Math.round(cue.durationSec * 1000),
            blendMode: "screen",
            opacity: cue.intensity,
            loop: true,
            fit: "cover",
          },
        })),
      ];
      const productionId = idea.id.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 100) || "share-apa-aja";
      const linkResponse = await fetch("/api/production-assets/link-library", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Studio-Upload-Key": uploadKey.trim() },
        body: JSON.stringify({ productionId, assets: libraryReferences }),
      });
      const linkPayload = await linkResponse.json() as { linked?: boolean; linkedCount?: number; error?: string };
      if (!linkResponse.ok || !linkPayload.linked || linkPayload.linkedCount !== libraryReferences.length) {
        throw new Error(linkPayload.error || "Referensi aset pustaka gagal disimpan secara lengkap.");
      }
      const metadata = {
        sourceVoCount: (audioTimeline || []).length,
        sourceSfxCount: selectedSfx.length,
        sourceVfxCount: selectedVfx.length,
        sourceVfxAssetIds: selectedVfx.map(item => item.asset!.id),
        bgmAssetId: bgmAsset?.id || null,
        bgmCueCount: bgmAsset ? 1 : 0,
        sampleRate: 44100,
        sceneGapMs: phase5SceneGapMs,
        sceneStarts,
        sourceLibraryAssetIds: libraryReferences.map(item => item.libraryAssetId),
        phase5SchemaVersion: phase5Blueprint.schemaVersion,
        studioProjectId: project.projectId,
        timelineEdited: true,
      };
      const query = new URLSearchParams({
        productionId,
        assetType: "derived_mix",
        sourcePhase: "5",
        filename: "DERIVED_MIX_" + productionId + ".wav",
        durationMs: String(phase5PreviewDurationMs),
        sourceProvider: "share-apa-aja-browser-audio-mixer",
        metadata: JSON.stringify(metadata),
      });
      const response = await fetch("/api/production-assets/upload?" + query.toString(), {
        method: "POST",
        headers: { "Content-Type": "audio/wav", "X-Studio-Upload-Key": uploadKey.trim() },
        body: phase5RenderedBlob,
      });
      const payload = await response.json() as { stored?: boolean; assetId?: string; error?: string };
      if (!response.ok || !payload.stored || !payload.assetId) throw new Error(payload.error || "derived_mix gagal disimpan ke Supabase.");
      setPhase5MixAssetId(payload.assetId);
      setPhase5MixDurationMs(phase5PreviewDurationMs);
      phase5MixInvalidatedRef.current = false;
      phase5DirtyRef.current = false;
      setPhase5EditorDirty(false);
      setPhase5MixStatus("Fase 5 dan derived_mix berhasil disimpan. Durasi " + (phase5PreviewDurationMs / 1000).toFixed(2) + " detik.");
    } catch (reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Gagal menyimpan Fase 5 ke Supabase.");
      setPhase5MixStatus("");
    } finally {
      setIsSavingPhase5(false);
    }
  }

  async function generatePhase5Blueprint() {
    if (!project || !allBlueprintsReady || isGeneratingPhase5) return;
    setIsGeneratingPhase5(true);
    setPhase5Error("");
    try {
      if (!(await invalidatePhase5Mix("phase5_blueprint_generated_or_regenerated"))) {
        setPhase5Error("Blueprint tidak dibuat karena derived_mix lama belum berhasil diamankan sebagai stale.");
        return;
      }
      phase5MixInvalidatedRef.current = true;
      phase5DirtyRef.current = true;
      setPhase5EditorDirty(true);
      setPhase5RenderedBlob(null);
      setPhase5PreviewDurationMs(0);
      setPhase5PreviewSceneStarts([]);
      setPhase5PreviewUrl(null);
      setPhase5CueEdits({});
      setPhase5AssetSelection({});
      setPhase5BgmEdit({ volume: 0.25, duckingVolume: 0.12 });
      setPhase5Blueprint(null);
      setPhase5MixAssetId("");
      setPhase5MixDurationMs(0);
      setPhase5MixStatus("");
      let voiceCursor = 0;
      const sceneStarts = new Map<number, number>();
      const audioScenes = (audioTimeline || []).map((scene, index, all) => {
        const startSec = Number(voiceCursor.toFixed(3));
        sceneStarts.set(scene.sceneId, startSec);
        voiceCursor += Number(scene.audioDurationSec || 0) + (index < all.length - 1 ? 0.5 : 0);
        return { sceneId: scene.sceneId, displayText: scene.displayText, audioDurationSec: Number(scene.audioDurationSec || 0), emotion: scene.emotion };
      });
      const shots = project.scenes.flatMap(scene => {
        let offset = 0;
        const base = sceneStarts.get(scene.sceneId) || 0;
        return (scene.shots || []).map(shot => {
          const startSec = Number((base + offset).toFixed(3));
          offset += shot.durationSec;
          return { shotId: shot.shotId, sceneId: scene.sceneId, startSec, endSec: Number((startSec + shot.durationSec).toFixed(3)), durationSec: shot.durationSec, composition: shot.composition, lighting: shot.lighting, cameraMovement: shot.cameraMovement };
        });
      });
      const response = await fetch("/api/phase5-sound-design", { method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({ projectId:project.projectId, category:project.category, narrativeStyle:project.narrativeStyle, ideaTitle:project.ideaTitle, audioScenes, shots }) });
      const payload = await response.json() as Phase5Blueprint & { error?:string };
      if(!response.ok || !payload.schema || !Array.isArray(payload.bgm) || !Array.isArray(payload.sfx) || !Array.isArray(payload.visualEffects) || !payload.validation?.rejectedUnknownEffectNames) throw new Error(payload.error || "Blueprint Fase 5 tidak lolos validasi.");
      const sfxPerScene = new Map<number, number>();
      const vfxPerScene = new Set<number>();
      const cappedSfx = payload.sfx.filter(cue => {
        if (cue.sceneId == null) return false;
        const count = sfxPerScene.get(cue.sceneId) || 0;
        if (count >= 2) return false;
        sfxPerScene.set(cue.sceneId, count + 1);
        return true;
      });
      const cappedVfx = payload.visualEffects.filter(cue => {
        if (cue.sceneId == null || vfxPerScene.has(cue.sceneId)) return false;
        vfxPerScene.add(cue.sceneId);
        return true;
      });
      const normalizedBlueprint = { ...payload, bgm: payload.bgm.slice(0, 1), sfx: cappedSfx, visualEffects: cappedVfx };
      setPhase5Blueprint(normalizedBlueprint);
      if (phase5LibraryAssets.length) applyPhase5AutoMatches(normalizedBlueprint, phase5LibraryAssets, true);
      setPhase5MixStatus("Blueprint siap. Pencocokan leksikal memilih maksimal 2 SFX dan 1 VFX per scene jika tag katalog cocok.");
    } catch(reason) {
      setPhase5Error(reason instanceof Error ? reason.message : "Generate blueprint Fase 5 gagal.");
    } finally { setIsGeneratingPhase5(false); }
  }

  function exportMasterTimeline() {    if (!project) return;
    let cursor = 0;
    const voiceTracks = (audioTimeline || []).map((scene, index, all) => {
      const durationSec = Number(scene.audioDurationSec || 0);
      const startSec = Number(cursor.toFixed(3));
      const endSec = Number((startSec + durationSec).toFixed(3));
      cursor = endSec + (index < all.length - 1 ? 0.5 : 0);
      return {
        sceneId: scene.sceneId,
        fileName: `VO_SCENE_${String(scene.sceneId).padStart(2, "0")}.mp3`,
        startSec,        endSec,
        durationSec,
        text: scene.displayText,
        emotion: scene.emotion,
        role: scene.role || scene.narrativeRole || "scene",
        voiceName: scene.voiceName,
        voiceId: scene.voiceId,
        assetStatus: scene.storageAssetId ? "stored_in_supabase" : "asset_required",
        storageAssetId: scene.storageAssetId || null
      };
    });
    const sceneStart = new Map(voiceTracks.map(item => [item.sceneId, item.startSec]));
    const visualTracks = project.scenes.flatMap(scene => {
      let shotOffset = 0;
      const baseStart = sceneStart.get(scene.sceneId) || 0;
      return (scene.shots || []).map(shot => {
        const startSec = Number((baseStart + shotOffset).toFixed(3));
        shotOffset += shot.durationSec;
        return {
          shotId: shot.shotId,
          sceneId: scene.sceneId,          startSec,
          endSec: Number((startSec + shot.durationSec).toFixed(3)),
          durationSec: shot.durationSec,
          cameraMovement: shot.cameraMovement,
          composition: shot.composition,
          lighting: shot.lighting,
          imagePrompt: shot.imagePrompt,
          videoPrompt: shot.videoPrompt,
          negativePrompt: shot.negativePrompt,
          media: {
            fileName: `VISUAL_${shot.shotId}.png`,
            status: shot.storageAssetId ? "stored_in_supabase" : shot.imageStatus === "ready" ? "canva_only_not_archived" : "asset_required",
            asset_required: !shot.storageAssetId,
            storageAssetId: shot.storageAssetId || null,
            canvaAssetId: shot.canvaAssetId || null,
            canvaJobId: shot.imageJobId || null
          }
        };
      });
    });
    const timeline = {
      schema: "share-apa-aja.master-timeline",
      schemaVersion: "1.0.0",
      project: {
        projectId: project.projectId,
        title: project.ideaTitle,
        category: project.category,
        narrativeStyle: project.narrativeStyle,
        aspectRatio: project.visualMoodBoard.aspectRatio,
        exportedAt: new Date().toISOString()
      },
      compatibility: {
        target: "Canva Design Editor via Share Apa Aja Canva App",
        importMode: "Private Supabase archive + Canva App SDK asset import",
        directJsonImportSupported: false,
        note: "File JSON ini adalah panduan timeline Share Apa Aja Studio. Gambar dapat dimasukkan melalui Canva App; blueprint SFX/BGM/VFX tersedia dalam Master Timeline; impor audio dan sinkronisasi otomatis masih memerlukan implementasi terpisah."
      },
      timeline: {
        timebase: "seconds",
        estimatedDurationSec: Number((cursor + 1).toFixed(3)),
        voiceTracks,
        visualTracks,
        transitions: project.scenes.filter(scene => scene.transitionToNext).map(scene => ({
          afterSceneId: scene.sceneId,
          type: scene.transitionToNext?.type,
          durationSec: scene.transitionToNext?.durationSec
        })),
        bgm: {
          status: phase5Blueprint ? "blueprint_ready_asset_required" : "phase_5_pending",
          asset_required: true,
          cues: phase5Blueprint?.bgm.map((cue, index) => ({ ...cue, libraryAssetId: phase5AssetSelection["bgm-" + index] || null, assetRequired: !phase5AssetSelection["bgm-" + index] })) || []
        },
        sfx: {
          status: phase5Blueprint ? "blueprint_ready_asset_required" : "phase_5_pending",
          asset_required: true,
          cues: phase5Blueprint?.sfx.map((cue, index) => ({ ...cue, libraryAssetId: phase5AssetSelection["sfx-" + index] || null, assetRequired: !phase5AssetSelection["sfx-" + index] })) || []
        },
        visualEffects: {
          status: phase5Blueprint ? "blueprint_ready_asset_required" : "phase_5_pending",
          asset_required: true,
          instructions: phase5Blueprint?.visualEffects.map((cue, index) => ({ ...cue, libraryAssetId: phase5AssetSelection["vfx-" + index] || null, assetRequired: !phase5AssetSelection["vfx-" + index] })) || []
        },
        derivedMix: {
          status: phase5MixAssetId ? "stored_in_supabase" : "stale_or_asset_required",
          asset_required: !phase5MixAssetId,
          storageAssetId: phase5MixAssetId || null,
          durationMs: phase5MixDurationMs || null,
          mimeType: phase5MixAssetId ? "audio/wav" : null
        },
        phase5: phase5Blueprint ? {
          schema: phase5Blueprint.schema,
          schemaVersion: phase5Blueprint.schemaVersion,
          summary: phase5Blueprint.summary,
          catalogPolicy: "canonical-vocabulary-only",
          catalogNotice: phase5Blueprint.catalogNotice,
          reviewNotes: phase5Blueprint.reviewNotes,
          validation: phase5Blueprint.validation
        } : null
      },
      visualMoodBoard: project.visualMoodBoard,
      assetChecklist: [
        ...voiceTracks.map(item => ({ type: "voiceover", fileName: item.fileName, status: item.assetStatus })),
        ...visualTracks.map(item => ({ type: "visual", fileName: item.media.fileName, status: item.media.status })),
        { type: "bgm", fileName: null, status: phase5Blueprint?.bgm.length ? "cue_ready_asset_required" : "asset_required" },
        { type: "sfx", fileName: null, status: phase5Blueprint?.sfx.length ? "cue_ready_asset_required" : "asset_required" },
        { type: "visual_effects", fileName: null, status: phase5Blueprint?.visualEffects.length ? "cue_ready_asset_required" : "asset_required" },
        { type: "derived_mix", fileName: phase5MixAssetId ? "DERIVED_MIX.wav" : null, status: phase5MixAssetId ? "stored_in_supabase" : "stale_or_asset_required" }
      ],      handoffInstructions: [
        "VO MP3 disimpan sebagai aset asli di private Supabase Storage; penambahan audio track ke desain Canva belum diaktifkan.",
        "Gambar Fase 4 disimpan ke Supabase dan dapat diambil melalui panel Share Apa Aja Studio di Canva.",
        "Fase 5 menyediakan cue SFX/BGM/VFX dan browser Audio Mixer menyimpan derived_mix WAV ke private Supabase Storage.",
        "Canva menerima satu track derived_mix; perubahan VO, SFX, atau BGM menandai mix sebelumnya sebagai stale dan wajib dirender ulang."
      ]
    };
    downloadJsonFile(timeline, `MASTER_TIMELINE_${project.projectId}.json`);
    setCopyStatus("Master Timeline JSON berhasil disiapkan untuk diunduh. VO tetap dibagikan satu per satu; JSON ini belum menjadi draft CapCut.");
  }

  const readyCount = project?.scenes.filter(scene => scene.status === "ready").length || 0;  const totalAudio = project?.scenes.reduce((sum, scene) => sum + scene.totalSceneDurationSec, 0) || 0;
  if (!projectRestored) return <div className="workspace-page director-engine-page"><main className="wrap empty-state">Memulihkan blueprint dan status gambar proyek...</main></div>;
  return <div className="workspace-page director-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className={"canva-connection " + (canvaStatus.connected && canvaStatus.canGenerate ? "is-connected" : "is-disconnected")} title={canvaStatus.message}><i /> CANVA {canvaStatus.connected ? (canvaStatus.canGenerate ? "TERHUBUNG" : "IZIN TERBATAS") : "BELUM TERHUBUNG"}</span>{canvaStatus.connected ? <button className="back-home" onClick={disconnectCanva}>Putuskan Koneksi</button> : <a className="back-home" href="/api/canva/connect" aria-disabled={!canvaStatus.configured} onClick={event => { if (!canvaStatus.configured) event.preventDefault(); }}>{canvaStatus.configured ? "Hubungkan Canva" : "Canva belum dikonfigurasi"}</a>}<span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke Fase 3</button><button className="back-home" onClick={onHome}>Beranda</button></div></div></header>
    <main className="wrap director-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>03 · Pencetak Suara</button><span>/</span><strong>04 · Penghasil Visual</strong></div>
      <section className="director-intro"><div><span className="eyebrow">FASE 04 · VISUAL CHOREOGRAPHY</span><h1>Terjemahkan suara.<br /><em>Bangun dunia visual.</em></h1><p>Gemma 4 26B membaca keseluruhan cerita, lalu membuat blueprint satu scene setiap kali. Durasi audio Fase 3 menjadi timeline yang tidak boleh diubah.</p></div><div className="director-mark">04<span>VISUAL</span></div></section>
      <section className="director-source-panel">
        <div className="director-panel-heading"><div><span className="eyebrow">INPUT TERKUNCI DARI FASE 1–3</span><h2>{idea.title}</h2><p>Kategori: {category} · Narrative Style: {narrativeStyle}</p></div><span className="director-duration">9:16</span></div>
        <div className="director-source-meta"><span>{audioTimeline?.length || 0} scene audio</span><span>{totalAudio.toFixed(2)} detik audio aktual</span><span>Durasi terkunci · Zero-Edit Rule</span></div>
        <details className="director-script-preview"><summary>Lihat naskah sumber yang dikunci</summary><p>{script}</p></details>
      </section>
      <section className="director-generate-panel">
        <div><span className="eyebrow">STEP 4A · PROJECT & MOODBOARD</span><h2>{project ? "MoodBoard proyek siap" : "Siapkan proyek visual"}</h2><p>Persiapan memeriksa integritas naskah dan durasi MP3 aktual, lalu membuat identitas visual konsisten untuk seluruh scene.</p></div>
        <button className="button-primary" onClick={prepareVisualProject} disabled={isPreparing || isGenerating || !audioTimeline?.length}>{isPreparing ? "Memeriksa input..." : project ? "Siapkan ulang proyek ↻" : "Generate Visual Project ✦"}</button>
      </section>
      {error && <div className="director-error" role="alert">{error}</div>}
      {project && <>
        <section className="director-result-heading"><div><span className="eyebrow">VISUAL MOODBOARD · {project.projectId}</span><h2>Identitas visual proyek</h2><p>{integrity ? "✓ Integritas naskah dan timeline audio terverifikasi." : "Pemeriksaan integritas belum terkonfirmasi."}</p></div><div className="director-result-actions"><span className="director-integrity">{readyCount}/{project.scenes.length} SCENE READY</span><button className="button-primary" onClick={exportMasterTimeline} disabled={readyCount !== project.scenes.length || !phase5Blueprint}>{phase5Blueprint ? "Export Master Timeline JSON ↓" : "Selesaikan Blueprint Fase 5 dahulu"}</button></div></section>
        <nav className="director-workspace-tabs" aria-label="Workspace Fase 4">
          <button type="button" className={activeDirectorTab === "visual" ? "active" : ""} onClick={() => setActiveDirectorTab("visual")}>Visual &amp; Gambar Shot <span>{generatedVisualShotCount}/{allVisualShots.length}</span></button>
          <button type="button" className={activeDirectorTab === "audio" ? "active" : ""} onClick={() => setActiveDirectorTab("audio")}>Blueprint Audio &amp; VFX <span>{phase5Blueprint ? "✓" : "—"}</span></button>
        </nav>
        {activeDirectorTab === "visual" && <>
        <section className="director-image-batch-toolbar director-batch-summary">
          <div className="director-image-batch-heading">
            <span className="eyebrow">STEP 4B · BATCH IMAGE GENERATION</span>
            <h3>Generate Semua Gambar</h3>
            <p>Antrean membaca seluruh JSON Shot dari semua scene. Jika satu scene memiliki beberapa shot, semuanya masuk antrean dan diproses satu per satu.</p>
            <strong>{archivedVisualShotCount}/{allVisualShots.length} gambar tersimpan di Supabase</strong>
          </div>
          <button className="button-primary" onClick={generateAllShotImages} disabled={!allBlueprintsReady || !canvaStatus.connected || !canvaStatus.canGenerate || isVisualBusy || (allVisualShots.length > 0 && generatedVisualShotCount === allVisualShots.length)}>
            {isBatchGeneratingImages ? "Memproses antrean gambar..." : allVisualShots.length > 0 && generatedVisualShotCount === allVisualShots.length ? "Semua Gambar Selesai Dibuat ✓" : imageBatchProgress.failed > 0 ? "Ulangi / Lanjutkan Generate yang Gagal" : "Generate Semua Gambar · Satu per Satu"}
          </button>
          {isBatchGeneratingImages && <div className="director-image-batch-progress"><div><strong>Generate {imageBatchProgress.processed}/{imageBatchProgress.total}</strong><span>{imageBatchProgress.failed} gagal</span></div><progress value={imageBatchProgress.processed} max={Math.max(1, imageBatchProgress.total)} /></div>}
          <div className="director-image-storage-batch">
            <div className="director-image-batch-heading">
              <span className="eyebrow">STEP 4C · SUPABASE ARCHIVE</span>
              <h3>Simpan Semua Gambar ke Supabase</h3>
              <p>Hanya gambar yang sudah selesai dibuat dan belum tersimpan yang akan diunggah. Proses ini tidak membuat gambar baru dan tidak memakai kredit Canva.</p>
              <strong>{archivedVisualShotCount}/{allVisualShots.length} gambar tersimpan · {archivableVisualShotCount} siap diarsipkan</strong>
            </div>
            <button className="button-primary" onClick={storeAllShotImages} disabled={!canvaStatus.connected || isVisualBusy || archivableVisualShotCount === 0}>
              {isStoringAllImages ? "Menyimpan semua gambar..." : archivedVisualShotCount === allVisualShots.length && allVisualShots.length > 0 ? "Semua Gambar Tersimpan ✓" : imageStorageProgress.failed > 0 ? "Coba Simpan Ulang Gambar yang Gagal" : "Simpan Semua Gambar ke Supabase"}
            </button>
            {isStoringAllImages && <div className="director-image-batch-progress"><div><strong>Upload {imageStorageProgress.processed}/{imageStorageProgress.total}</strong><span>{imageStorageProgress.failed} gagal</span></div><progress value={imageStorageProgress.processed} max={Math.max(1, imageStorageProgress.total)} /></div>}
            {!canvaStatus.connected && <small>Hubungkan Canva terlebih dahulu agar identitas pemilik aset dapat diverifikasi saat pengarsipan.</small>}
            {generatedVisualShotCount === 0 && <small>Belum ada gambar hasil generate. Tombol aktif setelah minimal satu gambar tersedia.</small>}
          </div>
          <small>Generate dan arsip Supabase adalah dua langkah terpisah. Jika upload gagal, retry hanya mengirim ulang gambar yang belum tersimpan; gambar tidak dibuat ulang.</small>
        </section>
        </>}
        {activeDirectorTab === "audio" && <>
        <section className="director-generate-panel director-phase5-panel">
          <div><span className="eyebrow">FASE 05 · SOUND DESIGN & VISUAL POST-PROCESSING</span><h2>AI Sound & Visual Director</h2><p>Gemma 4 26B mencocokkan SFX, BGM, dan VFX dengan makna narasi, durasi VO aktual, serta JSON Shot. Nama efek dibatasi pada kosakata standar; AI tidak boleh mengarang nama.</p>
            {phase5Blueprint && <><strong>{phase5Blueprint.validation.acceptedCueCount} cue tervalidasi · {phase5Blueprint.bgm.length} BGM · {phase5Blueprint.sfx.length} SFX · {phase5Blueprint.visualEffects.length} VFX</strong><p>{phase5Blueprint.summary}</p><small>{phase5Blueprint.catalogNotice}</small></>}
            {phase5Error && <div className="director-error" role="alert">{phase5Error}</div>}
          </div>
          <div><button className="button-primary" onClick={generatePhase5Blueprint} disabled={!allBlueprintsReady || isGeneratingPhase5}>{isGeneratingPhase5 ? "Gemma sedang menyusun timeline..." : phase5Blueprint ? "Buat Ulang Blueprint Fase 5" : "Generate Blueprint SFX · BGM · VFX"}</button>
            {phase5Blueprint && <button className="back-home" onClick={() => { setPhase5Blueprint(null); setPhase5Error(""); }}>Hapus Blueprint Fase 5</button>}
          </div>
          {phase5Blueprint && <div className="director-phase5-mixer">
            <div className="director-column-heading"><span className="eyebrow">STEP 5B · DERIVED AUDIO MIX</span><strong>{phase5MixAssetId ? "MIX TERSIMPAN" : "AUDIO MIXER"}</strong></div>
            <p>Ambil aset master dari pustaka privat, tempatkan SFX relatif terhadap awal VO scene, dan ducking BGM mengikuti aktivitas VO. Hasil akhir disimpan sebagai satu file WAV agar Canva menerima satu track audio.</p>
            <div className="director-phase5-library-upload">
              <strong>Tambah aset master ke pustaka privat</strong>
              <label className="field-label">Kategori aset
                <select value={phase5LibraryUploadCategory} onChange={event => { const category = event.target.value as "sfx"|"bgm"|"vfx"; setPhase5LibraryUploadCategory(category); setPhase5LibraryUploadGain(category === "bgm" ? "0.25" : category === "sfx" ? "0.85" : "1"); }} disabled={isUploadingPhase5LibraryAsset}>
                  <option value="sfx">SFX · Audio pendek</option><option value="bgm">BGM · Musik latar</option><option value="vfx">VFX · Overlay gambar/video</option>
                </select>
              </label>
              <label className="field-label">File master
                <input type="file" accept={phase5LibraryUploadCategory === "vfx" ? "image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime" : "audio/mpeg,audio/wav,audio/mp4,audio/aac,audio/ogg"} onChange={event => setPhase5LibraryUploadFile(event.target.files?.[0] || null)} disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Nama aset
                <input value={phase5LibraryUploadTitle} onChange={event => { const value = event.target.value; setPhase5LibraryUploadTitle(value); if (!phase5LibraryUploadSlug) setPhase5LibraryUploadSlug(value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")); }} placeholder="Contoh: Soft Whoosh Transition" disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Slug unik
                <input value={phase5LibraryUploadSlug} onChange={event => setPhase5LibraryUploadSlug(event.target.value.toLowerCase())} placeholder="sfx-soft-whoosh" disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Tags (pisahkan dengan koma)
                <input value={phase5LibraryUploadTags} onChange={event => setPhase5LibraryUploadTags(event.target.value)} placeholder="transisi, cepat, lembut" disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Durasi aset (ms, opsional)
                <input type="number" min="0" value={phase5LibraryUploadDuration} onChange={event => setPhase5LibraryUploadDuration(event.target.value)} disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Gain bawaan (0–1)
                <input type="number" min="0" max="1" step="0.01" value={phase5LibraryUploadGain} onChange={event => setPhase5LibraryUploadGain(event.target.value)} disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label">Lisensi / sumber aset (wajib)
                <input value={phase5LibraryUploadLicense} onChange={event => setPhase5LibraryUploadLicense(event.target.value)} placeholder="Contoh: dibuat sendiri / CC0 / lisensi pembelian..." disabled={isUploadingPhase5LibraryAsset} />
              </label>
              <label className="field-label"><span><input type="checkbox" checked={phase5LibraryUploadAiGenerated} onChange={event => setPhase5LibraryUploadAiGenerated(event.target.checked)} disabled={isUploadingPhase5LibraryAsset} /> Aset ini dibuat menggunakan AI</span></label>
              <button className="button-primary" type="button" onClick={() => void uploadPhase5LibraryAsset()} disabled={isUploadingPhase5LibraryAsset || !phase5LibraryUploadFile || !phase5LibraryUploadTitle.trim() || !phase5LibraryUploadSlug.trim() || !phase5LibraryUploadLicense.trim()}>{isUploadingPhase5LibraryAsset ? "Mengunggah aset master..." : "Simpan ke Pustaka Supabase"}</button>
              <small>File privat maksimal 25 MB. Isi lisensi/sumber agar aset tidak tercatat tanpa asal-usul yang jelas.</small>
            </div>
            <button className="back-home" type="button" onClick={() => void loadPhase5Library()} disabled={isLoadingPhase5Library}>{isLoadingPhase5Library ? "Memuat pustaka..." : phase5LibraryAssets.length ? "Perbarui Pustaka Aset" : "Muat Pustaka Aset"}</button>
            <small>{phase5LibraryAssets.length} aset aktif · {phase5LibraryAssets.filter(asset => asset.category === "sfx").length} SFX · {phase5LibraryAssets.filter(asset => asset.category === "bgm").length} BGM · {phase5LibraryAssets.filter(asset => asset.category === "vfx").length} VFX</small>
            <button className="back-home" type="button" onClick={() => void rerunPhase5AutoMatches()} disabled={!phase5LibraryAssets.length || isRenderingPhase5Mix || isSavingPhase5}>Cocokkan Ulang Otomatis dari Tags</button>
            <Phase5TimelineEditor
              scenes={(audioTimeline || []).map(scene => {
                const sceneStarts = (audioTimeline || []).reduce((map, item, index) => {
                  const start = (audioTimeline || []).slice(0, index).reduce((sum, previous) => sum + Math.round((previous.audioDurationSec || 0) * 1000) + phase5SceneGapMs, 0);
                  map.set(item.sceneId, start);
                  return map;
                }, new Map<number, number>());
                const sceneStart = sceneStarts.get(scene.sceneId) || 0;
                return {
                  sceneId: scene.sceneId,
                  narrationText: scene.displayText,
                  voDurationMs: Math.round((scene.audioDurationSec || 0) * 1000),
                  imagePreviewUrl: project.scenes.find(item => item.sceneId === scene.sceneId)?.shots?.find(shot => Boolean(shot.imageUrl))?.imageUrl,
                  sfx: phase5Blueprint.sfx.map((cue, index) => ({ cue, index })).filter(item => item.cue.sceneId === scene.sceneId).map(({ cue, index }) => {
                    const key = "sfx-" + index;
                    const selected = phase5LibraryAssets.find(asset => asset.id === phase5AssetSelection[key]);
                    const edit = phase5CueEdits[key];
                    return {
                      key,
                      sceneId: scene.sceneId,
                      shotId: cue.shotId,
                      name: cue.name,
                      reason: cue.reason,
                      offsetMs: edit?.offsetMs ?? Math.max(0, Math.round(cue.startSec * 1000 - sceneStart)),
                      durationMs: selected?.durationMs || 500,
                      volume: edit?.volume ?? cue.volume,
                      selectedAssetId: phase5AssetSelection[key] || "",
                    };
                  }),
                  vfx: phase5Blueprint.visualEffects.map((cue, index) => ({ cue, index })).filter(item => item.cue.sceneId === scene.sceneId).map(({ cue, index }) => ({
                    key: "vfx-" + index,
                    shotId: cue.shotId,
                    name: cue.name,
                    selectedAssetId: phase5AssetSelection["vfx-" + index] || "",
                  })),
                };
              })}
              library={phase5LibraryAssets}
              bgm={phase5Blueprint.bgm.length ? { selectedAssetId: phase5AssetSelection["bgm-0"] || "", volume: phase5BgmEdit.volume, duckingVolume: phase5BgmEdit.duckingVolume } : null}
              sceneGapMs={phase5SceneGapMs}
              dirty={phase5EditorDirty}
              previewUrl={phase5PreviewUrl}
              totalDurationMs={phase5PreviewDurationMs}
              rendering={isRenderingPhase5Mix}
              saving={isSavingPhase5}
              canRender={voScenesForMixReady}
              canSave={Boolean(phase5RenderedBlob && !phase5EditorDirty)}
              status={phase5MixStatus}
              error={phase5Error}
              onSfxChange={(key, patch) => void updatePhase5Sfx(key, patch)}
              onVfxChange={(key, assetId) => void updatePhase5Vfx(key, assetId)}
              onBgmChange={patch => void updatePhase5Bgm(patch)}
              onSceneGapChange={value => void updatePhase5SceneGap(value)}
              onRender={() => void renderPhase5Preview()}
              onSave={() => void savePhase5ToSupabase()}
            />
            {phase5MixAssetId && <small>Derived Mix tersimpan · Asset ID: {phase5MixAssetId} · Durasi: {(phase5MixDurationMs / 1000).toFixed(2)} detik</small>}
            <small>Preflight VO: {(audioTimeline || []).filter(scene => scene.audioDataUrl && scene.storageAssetId).length}/{(audioTimeline || []).length} scene tersimpan.</small>
          </div>}
          {phase5Blueprint && <div className="director-framework-grid">
            <article><span>BGM · MUSIK LATAR</span><h3>{phase5Blueprint.bgm.length} cue</h3><p>{phase5Blueprint.bgm.map(c=>c.name).join(", ") || "Tidak diperlukan"}</p></article>
            <article><span>SFX · EFEK SUARA</span><h3>{phase5Blueprint.sfx.length} cue</h3><p>{phase5Blueprint.sfx.map(c=>c.name).join(", ") || "Tidak diperlukan"}</p></article>
            <article><span>VFX · EFEK VISUAL</span><h3>{phase5Blueprint.visualEffects.length} cue</h3><p>{phase5Blueprint.visualEffects.map(c=>c.name).join(", ") || "Tidak diperlukan"}</p></article>
          </div>}
        </section>
        </>}
        {activeDirectorTab === "visual" && <>
        <details className="director-visual-guide" open={visualGuideOpen} onToggle={event => setVisualGuideOpen(event.currentTarget.open)}>
          <summary><strong>🎨 Visual Guide</strong><span>{project.visualMoodBoard.aspectRatio} · {project.visualMoodBoard.colorPalette} · {project.visualMoodBoard.lightingStyle}</span><b>{visualGuideOpen ? "Tutup detail ▲" : "Lihat Detail ▼"}</b></summary>
          <div className="director-visual-guide-details">
            <article><small>01 · FORMAT</small><strong>{project.visualMoodBoard.aspectRatio}</strong><p>{project.visualMoodBoard.visualConsistencyRule}</p></article>
            <article><small>02 · COLOR</small><strong>Color palette</strong><p>{project.visualMoodBoard.colorPalette}</p></article>
            <article><small>03 · LIGHT</small><strong>Lighting style</strong><p>{project.visualMoodBoard.lightingStyle}</p></article>
            <p><strong>Arah kategori &amp; gaya narasi:</strong> {project.visualMoodBoard.categoryDirection}. {project.visualMoodBoard.narrativeStyleDirection}</p>
          </div>
        </details>
        <nav className="director-scene-tabs" aria-label="Pilih scene">
          {project.scenes.map(scene => <button type="button" key={scene.sceneId} className={activeScene?.sceneId === scene.sceneId ? "active" : ""} onClick={() => { setActiveSceneId(scene.sceneId); setSelectedShotId(scene.shots?.[0]?.shotId || ""); }}>
            <span>Scene {String(scene.sceneId).padStart(2, "0")}</span><b>{scene.status === "ready" ? "✓" : scene.status === "generating" ? "◌" : scene.status === "error" ? "!" : "·"}</b>
          </button>)}
        </nav>
        <section className="director-split-workspace" aria-label="Workspace Scene dan Image Generator">
          <div className="director-scene-list director-scene-column">
            <div className="director-column-heading"><span className="eyebrow">KIRI · SCENE & JSON SHOT</span><strong>{project.scenes.length} Scene · {allVisualShots.length} Shot</strong></div>
            {project.scenes.filter(scene => scene.sceneId === activeScene?.sceneId).map(scene => <article className="director-scene-card" key={scene.sceneId}>
              <div className="director-scene-top"><strong>SCENE {String(scene.sceneId).padStart(2, "0")}</strong><span>{scene.role || "scene"}</span><span>{scene.totalSceneDurationSec.toFixed(2)} detik audio</span></div>
              <div className="director-vo"><small>NASKAH VO · TEKS TERKUNCI</small><p>“{scene.displayText}”</p></div>
              <div className="director-scene-fields"><div><small>RITME VISUAL</small><p>{scene.totalSceneDurationSec <= 5.5 ? "1 visual shot" : scene.totalSceneDurationSec <= 10 ? "2 visual shots" : "3 visual shots"}</p></div><div><small>EMOSI</small><p>{scene.emotion || "natural"}</p></div><div><small>STATUS</small><p><b>{scene.status === "ready" ? "Blueprint tersedia" : scene.status === "generating" ? "Gemma sedang bekerja..." : scene.status === "error" ? "Perlu dicoba ulang" : "Menunggu generate scene"}</b></p></div></div>
              {scene.errorMessage && <div className="director-error">{scene.errorMessage}</div>}
              {scene.status !== "ready" && <button className="button-primary" onClick={() => generateScene(scene.sceneId)} disabled={isPreparing || isGenerating}>{scene.status === "generating" ? "Generating..." : scene.status === "error" ? "Coba ulang Scene " + scene.sceneId : "Generate Blueprint Scene " + scene.sceneId}</button>}
              {scene.status === "ready" && scene.shots && <>
                <div className="director-scene-fields"><div><small>TRANSISI KE SCENE BERIKUTNYA</small><p>{scene.transitionToNext?.type} · {scene.transitionToNext?.durationSec.toFixed(2)} detik</p></div><div><small>TOTAL DURASI VISUAL</small><p>{scene.shots.reduce((sum, shot) => sum + shot.durationSec, 0).toFixed(2)} detik</p></div></div>
                <div className="director-shot-picker-list">
                  {scene.shots.map(shot => <article className={"director-shot-picker" + ((activeVisualShot?.shot.shotId === shot.shotId) ? " is-active" : "")} key={shot.shotId}>
                    <div className="director-scene-top"><strong>SHOT {shot.shotId}</strong><span>{shot.durationSec.toFixed(2)} detik</span><span>{shot.cameraMovement}</span></div>
                    <details className="director-shot-details"><summary><span>{shot.composition} · {shot.lighting}</span><b>Detail</b></summary><div><strong>KOMPOSISI</strong><p>{shot.composition}</p><strong>PENCAHAYAAN</strong><p>{shot.lighting}</p></div></details>
                    <div className="director-shot-picker-footer"><span>{shot.imageSource === "manual_upload" && shot.storageAssetId ? "✓ Upload manual tersimpan" : shot.imageStatus === "ready" ? "✓ Gambar tersedia" : shot.imageStatus === "generating" ? "◌ Proses gambar berjalan / menunggu" : shot.imageStatus === "error" ? "Perlu dicoba ulang" : "Belum ada gambar"}</span><button className="back-home" onClick={() => setSelectedShotId(shot.shotId)} aria-pressed={activeVisualShot?.shot.shotId === shot.shotId}>{activeVisualShot?.shot.shotId === shot.shotId ? "Shot dipilih" : "Pilih untuk gambar →"}</button></div>
                    <div className="director-shot-manual-actions"><label className="director-manual-upload">⬆ Upload gambar manual<input type="file" accept="image/png,image/jpeg,image/webp" disabled={isVisualBusy} onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void uploadManualShotImage(scene.sceneId, shot, file); event.currentTarget.value = ""; }} /></label><button className="director-copy-json" type="button" onClick={() => copyShotJson(scene, shot)}>📋 Salin JSON lengkap</button></div>
                    <details className="voice-json-details"><summary>JSON lengkap Shot {shot.shotId}</summary><pre>{JSON.stringify({ schema: "share-apa-aja.visual-shot.v1", project: { projectId: project.projectId, ideaTitle: project.ideaTitle, category: project.category, narrativeStyle: project.narrativeStyle, visualIdentity: project.visualMoodBoard }, scene: { sceneId: scene.sceneId, displayText: scene.displayText, totalSceneDurationSec: scene.totalSceneDurationSec, emotion: scene.emotion, role: scene.role, transitionToNext: scene.transitionToNext || null }, shot: { shotId: shot.shotId, durationSec: shot.durationSec, cameraMovement: shot.cameraMovement, composition: shot.composition, lighting: shot.lighting, imagePrompt: shot.imagePrompt, videoPrompt: shot.videoPrompt, negativePrompt: shot.negativePrompt }, renderInstructions: { aspectRatio: project.visualMoodBoard.aspectRatio, visualConsistencyRule: project.visualMoodBoard.visualConsistencyRule, colorPalette: project.visualMoodBoard.colorPalette, lightingStyle: project.visualMoodBoard.lightingStyle, categoryDirection: project.visualMoodBoard.categoryDirection, narrativeStyleDirection: project.visualMoodBoard.narrativeStyleDirection } }, null, 2)}</pre></details>
                    <button className="director-copy-icon" type="button" onClick={() => copyShotJson(scene, shot)} aria-label={"Salin JSON Shot " + shot.shotId} title="Salin JSON">📋</button>
                  </article>)}
                </div>
              </>}
            </article>)}
          </div>
          <aside className="director-image-workspace" aria-label="Image Generator">
            <div className="director-column-heading"><span className="eyebrow">KANAN · IMAGE GENERATOR</span><strong>{activeVisualShot ? "SHOT " + activeVisualShot.shot.shotId : "Pilih shot"}</strong></div>
            {activeVisualShot ? <>
              <div className="director-image-selected-meta"><span>SCENE {String(activeVisualShot.scene.sceneId).padStart(2, "0")}</span><span>{activeVisualShot.shot.durationSec.toFixed(2)} detik</span><span>{project.visualMoodBoard.aspectRatio}</span></div>
              <h3 className="director-image-title">Visual {activeVisualShot.shot.shotId}</h3>
              <div className={"director-image-stage" + (generatingShotIds.includes(activeVisualShot.shot.shotId) ? " is-generating" : "")}>
                {activeVisualShot.shot.imageUrl
                  ? <><img src={activeVisualShot.shot.imageUrl} alt={"Hasil gambar " + activeVisualShot.shot.shotId} />{activeVisualShot.shot.imageStatus === "generating" && <div className="director-image-overlay" role="status"><span className="director-image-spinner" /><strong>{generatingShotIds.includes(activeVisualShot.shot.shotId) ? "Sedang membuat gambar..." : "Menunggu hasil Canva..."}</strong></div>}</>
                  : generatingShotIds.includes(activeVisualShot.shot.shotId)
                    ? <div className="director-image-loading" role="status" aria-live="polite"><span className="director-image-spinner" /><strong>Sedang membuat gambar...</strong><small>Canva AI sedang memproses JSON Shot {activeVisualShot.shot.shotId}.</small></div>
                    : activeVisualShot.shot.imageStatus === "generating"
                      ? <div className="director-image-loading is-pending"><span className="director-image-spinner" /><strong>Menunggu hasil Canva</strong><small>Job tersimpan. Periksa hasil untuk melanjutkan tanpa membuat gambar baru.</small></div>
                      : <div className="director-image-empty"><span className="director-image-empty-icon">▧</span><strong>Area hasil gambar</strong><small>Gambar akan mengikuti rasio {project.visualMoodBoard.aspectRatio}.</small></div>}
              </div>
              {activeVisualShot.shot.imageUrl && <div className="director-image-meta"><strong>{activeVisualShot.shot.imageSource === "manual_upload" ? "Gambar manual siap" : "Gambar siap · Canva"}</strong><span>{activeVisualShot.shot.storageAssetId ? "Tersimpan di Supabase" : activeVisualShot.shot.canvaAssetId ? "Tersimpan di akun Canva" : "Tautan sementara Canva"}</span></div>}
              {activeVisualShot.shot.imageError && <div className="director-error">{activeVisualShot.shot.imageError}</div>}
              <label className="director-manual-upload director-image-manual-upload">⬆ Upload gambar manual dari perangkat<input type="file" accept="image/png,image/jpeg,image/webp" disabled={isVisualBusy} onChange={event => { const file = event.currentTarget.files?.[0]; if (file) void uploadManualShotImage(activeVisualShot.scene.sceneId, activeVisualShot.shot, file); event.currentTarget.value = ""; }} /></label>
              {activeVisualShot.shot.imageUrl && (activeVisualShot.shot.storageAssetId
                ? <><span className="director-image-meta">✓ Arsip asli tersimpan di Supabase</span>{activeVisualShot.shot.imageSource !== "manual_upload" && <><a className="button-primary" href="https://www.canva.com/" target="_blank" rel="noreferrer">↗ Buka Canva</a><small className="director-image-canva-note">Gambar dapat diambil melalui panel Share Apa Aja Studio di Canva.</small></>}</>
                : <button className="button-primary" onClick={() => storeExistingShotImage(activeVisualShot.scene.sceneId, activeVisualShot.shot)} disabled={isVisualBusy}>{generatingShotIds.includes(activeVisualShot.shot.shotId) ? "Menyimpan ke Supabase..." : "Simpan Gambar ke Supabase"}</button>)}
              {canvaStatus.canGenerate && <button className="button-primary director-image-generate" onClick={() => generateShotImage(activeVisualShot.scene.sceneId, activeVisualShot.shot)} disabled={isVisualBusy}>{activeVisualShot.shot.imageStatus === "generating" && activeVisualShot.shot.imageJobId ? "Periksa Hasil Canva · tanpa kredit baru" : activeVisualShot.shot.imageStatus === "generating" ? "Membuat gambar di Canva..." : activeVisualShot.shot.imageStatus === "ready" ? "Buat Ulang Gambar · gunakan kredit Canva" : "Buat Gambar di Canva · gunakan kredit Canva"}</button>}
              <details className="voice-json-details director-prompt-drawer"><summary>Prompt &amp; JSON Shot</summary>
                <details><summary>Image Prompt · English</summary><pre>{activeVisualShot.shot.imagePrompt}</pre><button className="back-home" onClick={() => copyPrompt(activeVisualShot.shot.imagePrompt, "Image prompt Shot " + activeVisualShot.shot.shotId)}>Salin Image Prompt</button></details>
                <details><summary>Video Prompt · English</summary><pre>{activeVisualShot.shot.videoPrompt}</pre><button className="back-home" onClick={() => copyPrompt(activeVisualShot.shot.videoPrompt, "Video prompt Shot " + activeVisualShot.shot.shotId)}>Salin Video Prompt</button></details>
                <details><summary>Negative Prompt</summary><pre>{activeVisualShot.shot.negativePrompt}</pre><button className="back-home" onClick={() => copyPrompt(activeVisualShot.shot.negativePrompt, "Negative prompt Shot " + activeVisualShot.shot.shotId)}>Salin Negative Prompt</button></details>
                <details><summary>JSON Shot Lengkap</summary><pre>{JSON.stringify({ projectId: project.projectId, visualMoodBoard: project.visualMoodBoard, sceneId: activeVisualShot.scene.sceneId, shot: activeVisualShot.shot }, null, 2)}</pre></details>
              </details>
            </> : <div className="director-image-empty"><strong>Belum ada Shot siap.</strong><small>Generate Blueprint Scene terlebih dahulu agar JSON Shot tersedia di panel kiri.</small></div>}
          </aside>
        </section>
        <div className="director-sticky-actions" role="region" aria-label="Aksi gambar Fase 4">
          <div className="director-sticky-progress"><strong>{archivedVisualShotCount}/{allVisualShots.length} tersimpan</strong><small>{generatedVisualShotCount} gambar dibuat · {archivableVisualShotCount} siap disimpan</small></div>
          <button className="back-home director-sticky-generate" type="button" onClick={generateAllShotImages} disabled={!allBlueprintsReady || !canvaStatus.connected || !canvaStatus.canGenerate || isVisualBusy || (allVisualShots.length > 0 && generatedVisualShotCount === allVisualShots.length)}>{isBatchGeneratingImages ? "Generate..." : "Generate Semua (" + generatedVisualShotCount + "/" + allVisualShots.length + ")"}</button>
          <button className={"button-primary director-sticky-save" + (archivableVisualShotCount > 0 ? " is-ready" : "")} type="button" onClick={storeAllShotImages} disabled={!canvaStatus.connected || isVisualBusy || archivableVisualShotCount === 0}>{isStoringAllImages ? "Menyimpan..." : "Simpan ke Supabase (" + archivedVisualShotCount + "/" + allVisualShots.length + ")"}</button>
        </div>
        </>}
        {(copyStatus || imageHandoffStatus) && <div className="director-handoff-note" role="status">{[copyStatus, imageHandoffStatus].filter(Boolean).join(" · ")}</div>}
        <section className="director-handoff-note"><strong>Fase 4 · Canva Image Generation</strong><p>{canvaStatus.message} Pembuatan gambar hanya berjalan setelah tombol per-shot ditekan dan menggunakan jatah AI Canva akun yang terhubung. Setiap gambar yang berhasil disimpan tercatat sebagai aset di akun Canva dan dapat ditemukan melalui Uploads.</p><a href="https://www.canva.com/developers/apps/" target="_blank" rel="noreferrer">Buka Canva Developer Portal ↗</a></section>
      </>}
    </main>
  </div>;
}export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [canvaStatus, setCanvaStatus] = useState<CanvaConnectionStatus>({ configured: false, connected: false, canGenerate: false, message: "Memeriksa koneksi Canva..." });
  const [canvaStatusChecked, setCanvaStatusChecked] = useState(false);
  const [showCanvaGate, setShowCanvaGate] = useState(false);
  const [voiceSource, setVoiceSource] = useState<{ script: string; duration: number; idea: Idea; category: string; narrativeStyle: string; audioTimeline: VoiceScene[] } | null>(null);
  const [savedIdea, setSavedIdea] = useState<Idea | null>(null);
  const [selectedScript, setSelectedScript] = useState<ScriptRecord | null>(null);
  const [directorSource, setDirectorSource] = useState<{ script: string; duration: number; idea: Idea; audioTimeline: VoiceScene[]; category: string; narrativeStyle: string } | null>(null);
  async function refreshCanvaStatus() {
    try {
      const response = await fetch("/api/canva/status", { cache: "no-store" });
      if (!response.ok) throw new Error("Status Canva tidak dapat diverifikasi.");
      const payload = await response.json() as CanvaConnectionStatus;
      setCanvaStatus(payload);
      setCanvaStatusChecked(true);
      return payload;
    } catch {
      const failedStatus = { configured: false, connected: false, canGenerate: false, message: "Status Canva tidak dapat diverifikasi. Periksa koneksi internet lalu coba lagi." };
      setCanvaStatus(failedStatus);
      setCanvaStatusChecked(true);
      return failedStatus;
    }
  }
  useEffect(() => { void refreshCanvaStatus(); }, []);
  useEffect(() => {
    let active = true;
    void loadWorkspace<{ page: Page; voiceSource: typeof voiceSource; savedIdea: Idea | null; selectedScript: ScriptRecord | null; directorSource: typeof directorSource }>("active-app")
      .then(snapshot => {
        if (!active || !snapshot) return;
        setSavedIdea(snapshot.savedIdea ?? null);
        setSelectedScript(snapshot.selectedScript ?? null);
        setVoiceSource(snapshot.voiceSource ?? null);
        setDirectorSource(snapshot.directorSource ?? null);
        setPage(snapshot.page === "director" && !snapshot.directorSource ? "home" : snapshot.page);
      })
      .catch(() => {})
      .finally(() => { if (active) { if (new URLSearchParams(window.location.search).get("resume") === "1") window.history.replaceState({}, "", window.location.pathname); setWorkspaceReady(true); } });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!workspaceReady) return;
    void saveWorkspace("active-app", { page, voiceSource, savedIdea, selectedScript, directorSource }).catch(() => console.warn("[workspace-recovery] Could not persist active app state."));
  }, [workspaceReady, page, voiceSource, savedIdea, selectedScript, directorSource]);
  async function startDiscovery() {
    setShowCanvaGate(true);
    setCanvaStatusChecked(false);
    const status = await refreshCanvaStatus();
    if (status.connected && status.canGenerate) {
      setShowCanvaGate(false);
      setPage("ideas");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }
  function openLibrary() { setPage("library"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function chooseIdea(idea: Idea) { setSavedIdea(idea); setSelectedScript(null); }
  function continueToStory() { if (savedIdea) { setSelectedScript(null); setPage("story"); window.scrollTo({ top: 0, behavior: "smooth" }); } }
  function openSavedScript(record: ScriptRecord) { setSelectedScript(record); setSavedIdea(record.idea as Idea); setPage("story"); window.scrollTo({ top: 0, behavior: "smooth" }); }  function goHome() { setPage("home"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (!workspaceReady) return <main className="workspace-page"><div className="wrap empty-state">Memulihkan proyek terakhir...</div></main>;
  if (page === "home") return <HomePage onStart={startDiscovery} onLibrary={openLibrary} onCanvaStatusChange={status => { setCanvaStatus(status); setCanvaStatusChecked(true); }} canvaStatus={canvaStatus} canvaStatusChecked={canvaStatusChecked} showCanvaGate={showCanvaGate} onCloseCanvaGate={() => setShowCanvaGate(false)} />;
  if (page === "library") return <ScriptLibrary onHome={goHome} onOpen={openSavedScript} />;
  if (page === "voice" && voiceSource) return <VoiceEngine script={voiceSource.script} duration={voiceSource.duration} idea={voiceSource.idea} category={voiceSource.category} narrativeStyle={voiceSource.narrativeStyle} onBack={() => setPage("story")} onHome={goHome} onDirector={(script, duration, audioTimeline) => { setDirectorSource({ script, duration, idea: voiceSource.idea, audioTimeline, category: voiceSource.category, narrativeStyle: voiceSource.narrativeStyle }); setVoiceSource(current => current ? { ...current, audioTimeline } : current); setPage("director"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />;
  if (page === "director" && directorSource) return <DirectorEngine script={directorSource.script} idea={directorSource.idea} audioTimeline={directorSource.audioTimeline} category={directorSource.category} narrativeStyle={directorSource.narrativeStyle} onBack={() => setPage("voice")} onHome={goHome} />;
  if (page === "story" && savedIdea) return <StoryEngine key={selectedScript?.id || savedIdea.id} idea={savedIdea} initialRecord={selectedScript} onBack={startDiscovery} onHome={goHome} onLibrary={openLibrary} onVoice={(script, duration, category, narrativeStyle) => { setVoiceSource({ script, duration, idea: savedIdea, category, narrativeStyle, audioTimeline: [] }); setPage("voice"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />;
  return <IdeaDiscovery onHome={goHome} onSaveIdea={chooseIdea} onContinue={continueToStory} onLibrary={openLibrary} savedIdea={savedIdea} />;
}