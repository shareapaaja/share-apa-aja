import { useEffect, useMemo, useRef, useState } from "react";
import { deleteScript, listScripts, saveScript, type ScriptRecord, type ScriptVersion } from "./lib/script-storage";

type Page = "home" | "ideas" | "story" | "library" | "director";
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
type Idea = { id: string; title: string; hook: string; summary: string; format: string; score: number; reason: string; category: string; sourceType?: "trend" | "news" | "api"; publishedAt?: string; source?: string; sourceUrl?: string; evidenceUrl?: string; hashtag?: string; posts?: number; views?: number; rank?: number; trendPeriod?: string; checkedAt?: string; strongTrend?: boolean; freshnessLabel?: string; ageDays?: number | null; publisherScore?: number; contextSource?: string; contextUrl?: string; trendTopic?: string; creativeBrief?: IdeaBrief; subcategories?: string[] };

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
  { number: "01", icon: "✳", title: "Pencari Ide", text: "Pilih kategori, temukan ide, dan periksa sumbernya." },
  { number: "02", icon: "✎", title: "Penulis Narasi", text: "Kembangkan ide terpilih menjadi narasi edukasi dan motivasi." },
  { number: "03", icon: "▤", title: "Rancang Storyboard", text: "Ubah cerita menjadi scene, shot, dan arahan visual." },
  { number: "04", icon: "◈", title: "Siapkan Produksi", text: "Lengkapi moodboard, editing blueprint, dan sound blueprint." },
  { number: "05", icon: "✓", title: "QC & Handoff", text: "Tinjau konsistensi lalu serahkan paket siap produksi." },
];

function Brand({ onClick }: { onClick: () => void }) {
  return <button className="brand" onClick={onClick} aria-label="Share Apa Aja Studio, kembali ke Beranda">
    <span className="brand-mark">S</span><span className="brand-copy"><strong>SHARE APA AJA STUDIO</strong><small>EDUCATION & MOTIVATION STUDIO</small></span>
  </button>;
}

function HomePage({ onStart, onLibrary }: { onStart: () => void; onLibrary: () => void }) {
  return <main className="home-page">
    <header className="home-nav wrap">
      <Brand onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
      <nav aria-label="Navigasi utama">
        <a href="#beranda">Beranda</a><a href="#alur">Cara Kerja</a><a href="#studio">Studio</a>
      </nav>
      <div className="home-nav-actions"><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="nav-cta" onClick={onStart}>Mulai Cari Ide <span>↗</span></button></div>
    </header>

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

    <section className="section wrap" id="studio">
      <div className="section-heading"><span className="eyebrow">ONE CONNECTED WORKSPACE</span><h2>Bukan sekadar mencari ide.</h2><p>Setiap tahap saling terhubung. Hasil akhirnya adalah paket pra-produksi yang bisa ditinjau dan diedit.</p></div>
      <div className="feature-grid">
        <article className="feature-card feature-main"><span className="feature-index">01 / START HERE</span><div className="feature-icon">✳</div><h3>Pencari Ide</h3><p>Temukan topik, sudut pembuka, dan peluang cerita sebelum masuk ke penulisan naskah.</p><button onClick={onStart}>Jelajahi ide <b>→</b></button><span className="feature-watermark">01</span></article>
        <article className="feature-card"><span className="feature-index">02 / STORY</span><div className="feature-icon">✎</div><h3>Story Development</h3><p>Kembangkan ide menjadi cerita dengan hook, eskalasi, dan payoff yang kuat.</p><span className="feature-muted">Tahap berikutnya</span><span className="feature-watermark">02</span></article>
        <article className="feature-card"><span className="feature-index">03 / VISUAL</span><div className="feature-icon">▤</div><h3>Visual Planning</h3><p>Rancang scene, shot, moodboard, dan arahan visual yang konsisten.</p><span className="feature-muted">Tahap berikutnya</span><span className="feature-watermark">03</span></article>
      </div>
    </section>

    <section className="section workflow-section" id="alur">
      <div className="wrap"><div className="section-heading"><span className="eyebrow">FROM IDEA TO PRODUCTION PLAN</span><h2>Lima langkah. Satu cerita utuh.</h2><p>Alur pra-produksi yang menjaga setiap keputusan kreatif tetap terhubung.</p></div>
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
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [newsIdeas, setNewsIdeas] = useState<Idea[]>([]);
  const [newsError, setNewsError] = useState("");
  const [newsSourceStatus, setNewsSourceStatus] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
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
      const response = await fetch("/api/idea-analyze", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: savedIdea, sourceText, durationSeconds: 120 }) });
      const payload = await response.json() as { brief?: IdeaBrief; error?: string; research?: { selectedArticleUrlProvided?: boolean; selectedArticleHost?: string; searchResultsCount?: number; sourcesFound?: number; fetchableArticles?: number; sourcesReadCount?: number; failedReads?: number; searchDiagnostics?: string[]; readDiagnostics?: string[] } };
      if (!response.ok || !payload.brief) {
        const diagnostics = payload.research;
        const detail = diagnostics ? [
          "Diagnostik: URL artikel " + (diagnostics.selectedArticleUrlProvided ? "tersedia (" + diagnostics.selectedArticleHost + ")" : "tidak terkirim"),
          "hasil pencarian " + (diagnostics.searchResultsCount ?? 0),
          "kandidat " + (diagnostics.sourcesFound ?? 0),
          "artikel berhasil diambil " + (diagnostics.fetchableArticles ?? 0),
          "penerbit independen terbaca " + (diagnostics.sourcesReadCount ?? 0),
          ...(diagnostics.searchDiagnostics || []).slice(0, 4),
          ...(diagnostics.readDiagnostics || []).slice(0, 6)
        ].join(" · ") : "";
        throw new Error([payload.error || "AI belum berhasil menganalisis ide.", detail].filter(Boolean).join("\\n"));
      }
      onSaveIdea({ ...savedIdea, creativeBrief: payload.brief });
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
    const wikiTopics = trendResult.status === "fulfilled"
      ? (trendResult.value.ideas || []).filter((item: any) => item.score >= 60)
          .filter((item: any) => !focus || (item.title + " " + item.hook + " " + item.summary + " " + item.hashtag).toLocaleLowerCase("id-ID").includes(focus))
          .slice(0, 3).map((item: any) => String(item.hashtag || "").replace(/^#/, "").trim()).filter(Boolean)
      : [];
    const topicParam = wikiTopics.length ? "&topics=" + encodeURIComponent(wikiTopics.join("|")) : "";
    const newsTask = fetch(`/api/idea-news?category=${encodeURIComponent(selectedCategory.slug)}${topicParam}`, { cache: "no-store" })
      .then(async response => { const type = response.headers.get("content-type") || ""; if (!type.includes("application/json")) { const body = (await response.text()).slice(0, 160); throw new Error(`Endpoint berita tidak mengembalikan JSON (HTTP ${response.status}). ${body.startsWith("<") ? "Server mengirim HTML, bukan data API." : ""}`); } const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Sumber berita sedang tidak tersedia."); return payload; });
    const [newsResult] = await Promise.allSettled([newsTask]);
    if (trendResult.status === "fulfilled") {
      const payload = trendResult.value;
      const matchingIdeas = (payload.ideas || []).filter((item: any) => item.score >= 60)
        .filter((item: any) => !focus || (item.title + " " + item.hook + " " + item.summary + " " + item.hashtag).toLocaleLowerCase("id-ID").includes(focus))
        .slice(0, 5).map((item: any) => ({ ...item, sourceType: "trend" as const,
          reason: `Peringkat #${item.rank} · ${Number(item.posts || 0).toLocaleString("id-ID")} unggahan · ${Number(item.views || 0).toLocaleString("id-ID")} tayangan · periode ${item.trendPeriod}` }));
      setIdeas(matchingIdeas);
      setLastUpdated(`snapshot ${payload.sourceSnapshot || "sumber"} · data tren ${payload.trendDataAsOf || "terbaru"}`);
      if (!matchingIdeas.length) setSourceError("Belum ada tren TikTok kategori ini yang cocok dan lolos skor minimum 60/100. Hasil tidak akan diisi dengan tren rekaan.");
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
          sourceType: "news" as const, source: item.source, sourceUrl: item.sourceUrl, evidenceUrl: item.url,
          publishedAt: item.publishedAt, checkedAt: payload.fetchedAt, freshnessLabel: item.freshnessLabel, ageDays: item.ageDays, publisherScore: item.publisherScore }));
      const apiIdeas = (payload.apiIdeas || []).filter((item: any) => !focus || (item.title + " " + item.summary).toLocaleLowerCase("id-ID").includes(focus))
        .map((item: any, index: number) => ({ id: "api-" + selectedCategory.slug + "-" + index,
          title: item.title, hook: "Apa hal menarik yang bisa kita pelajari dari fakta ini?",
          summary: item.summary, format: "Referensi pengetahuan · API",
          score: 0, reason: item.trendTopic ? "Konteks Wikipedia untuk topik TikTok #" + item.trendTopic + "; bukan indikator tren atau bukti final." : "Materi pengetahuan pendukung dari " + item.source + "; perlu verifikasi tambahan sebelum menjadi naskah.", category: selectedCategory.name,
          sourceType: "api" as const, source: item.source, sourceUrl: "", evidenceUrl: "", contextSource: item.source, contextUrl: item.url, trendTopic: item.trendTopic,
          publishedAt: item.publishedAt || "", checkedAt: payload.fetchedAt, freshnessLabel: "REFERENSI API" }));
      setNewsIdeas([...articles, ...apiIdeas]);
      if (!articles.length && !apiIdeas.length) setNewsError("Belum ada artikel atau referensi API yang cocok pada kategori ini. Coba refresh.");
    } else { setNewsError(newsResult.reason instanceof Error ? newsResult.reason.message : "Data berita tidak dapat diakses."); setNewsSourceStatus("Status sumber tidak tersedia karena endpoint berita gagal."); }
    setHasSearched(true); setIsSearching(false);
  }

  return <div className="workspace-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="back-home" onClick={onHome}>← Beranda</button></div></div></header>
    <main className="wrap discovery-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><strong>01 · Pencari Ide</strong></div>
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
      {hasSearched && <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">TREND-BASED IDEA DISCOVERY</span><h2>{ideas.length} ide tren ditemukan</h2><p>Hanya tren TikTok Indonesia dengan skor minimal 60/100 yang ditampilkan. Maksimal 5 ide; jumlah mengikuti data valid. {lastUpdated ? `Data diambil: ${lastUpdated}` : ""}</p></div><button className="text-button" onClick={discover}>↻ Refresh</button></div>
        {sourceError && <div className="empty-state">{sourceError}</div>}
        {ideas.map((idea, index) => <article className="idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">IDE 0{index + 1}</span><span className="format-tag">TREND TIKTOK · {idea.hashtag}</span>{idea.strongTrend && <span className="format-tag">🔥 SKOR TREN KUAT</span>}<span className="opportunity-score">{idea.score}/100</span></div><h3>{idea.title}</h3><p className="idea-hook"><strong>Hook</strong>{idea.hook}</p><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>DATA TREN</span>{idea.source} · {idea.reason} · Diperiksa {idea.checkedAt}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Buka laporan ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Bukti data ↗</a>{idea.contextUrl && <a href={idea.contextUrl} target="_blank" rel="noreferrer">{idea.contextSource || "Referensi pendukung"} ↗</a>}<span>{idea.views?.toLocaleString("id-ID")} tayangan</span><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}

      {hasSearched && <section className="results-panel news-results-panel"><div className="results-heading"><div><span className="eyebrow">BERITA & IDE TERBARU</span><h2>{newsIdeas.length} artikel & referensi ditemukan</h2><p>Artikel RSS disaring berdasarkan relevansi dan kebaruan. Referensi API ditampilkan sebagai inspirasi awal, bukan bukti final. Berita populer tidak otomatis berarti viral di TikTok.</p></div><span className="format-tag">MULTI-SUMBER</span></div>{newsSourceStatus && <p className="source-status">{newsSourceStatus}</p>}
        {newsError && <div className="empty-state">{newsError}</div>}
        {newsIdeas.map((idea, index) => <article className="idea-card news-idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">{idea.sourceType === "api" ? "REFERENSI " : "BERITA "}{String(index + 1).padStart(2,"0")}</span><span className="format-tag">{idea.freshnessLabel || idea.source}</span></div><h3>{idea.title}</h3><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>{idea.sourceType === "api" ? "SUMBER DATA" : "DITERBITKAN"}</span>{idea.sourceType === "api" ? idea.source : (idea.publishedAt ? new Date(idea.publishedAt).toLocaleString("id-ID") : "Tanggal tidak disediakan sumber")}{idea.sourceType === "api" && idea.trendTopic ? ` · Konteks untuk topik TikTok #${idea.trendTopic} (bukan indikator tren)` : ""} · Diambil {idea.checkedAt ? new Date(idea.checkedAt).toLocaleString("id-ID") : "baru saja"}</div><div className="idea-card-bottom"><a href={idea.sourceType === "api" ? idea.contextUrl : idea.sourceUrl} target="_blank" rel="noreferrer">{idea.sourceType === "api" ? "Buka sumber API ↗" : "Feed sumber ↗"}</a><a href={idea.sourceType === "api" ? idea.contextUrl : idea.evidenceUrl} target="_blank" rel="noreferrer">{idea.sourceType === "api" ? "Lihat referensi ↗" : "Baca artikel asli ↗"}</a><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}
      {savedIdea && <section className="saved-idea-panel"><div className="saved-idea-content"><span className="eyebrow">IDE DIPILIH · CREATIVE BRIEF FASE 1</span><h2>{savedIdea.creativeBrief?.workingTitle || savedIdea.title}</h2><p>{savedIdea.title}</p>
        {!savedIdea.creativeBrief && <><p>Pencari Ide akan mencari sumber sesuai kategori, membaca dan membandingkan artikel, lalu memeriksa fakta sebelum menyajikan ide terpilih. Kamu tidak perlu menempelkan artikel.</p><details className="optional-source-details"><summary>Tambah materi sumber tambahan (opsional)</summary><label className="field-label" htmlFor="idea-source-text">Materi tambahan untuk konteks khusus</label><textarea id="idea-source-text" className="idea-source-text" value={sourceText} onChange={(event) => setSourceText(event.target.value)} maxLength={9000} placeholder="Jika ada dokumen, kutipan, atau konteks tambahan, kamu boleh menempelkannya di sini. Ini tidak menggantikan riset mandiri AI." /></details><p>Fase 1 — Pencari Ide — hanya menemukan, meneliti, dan memverifikasi ide. Penulisan narasi sepenuhnya menjadi tugas Fase 2 — Penulis Narasi.</p>{analysisError && <div className="story-ai-error" role="alert">{analysisError}</div>}<div className="saved-idea-actions"><button className="button-primary" onClick={analyzeSelectedIdea} disabled={isAnalyzingIdea}>{isAnalyzingIdea ? "Menganalisis ide..." : "Analisis ide & buat Creative Brief ↗"}</button></div></>}
        {savedIdea.creativeBrief && <div className="idea-brief">
          <section><span className="eyebrow">RAW SEED · BAHAN IDE TERVERIFIKASI</span><div className="idea-brief-grid"><div><strong>Fakta inti</strong><p>{savedIdea.creativeBrief.rawSeed?.coreFact || "Belum tersedia pada Creative Brief lama."}</p></div><div><strong>Sudut pandang edukasi</strong><p>{savedIdea.creativeBrief.rawSeed?.educationalAngle || "Belum tersedia pada Creative Brief lama."}</p></div><div><strong>Sudut pandang motivasi</strong><p>{savedIdea.creativeBrief.rawSeed?.motivationalAngle || "Belum tersedia pada Creative Brief lama."}</p></div></div>{savedIdea.creativeBrief.rawSeed?.evidence?.length > 0 && <div><strong>Kutipan bukti Raw Seed</strong>{savedIdea.creativeBrief.rawSeed.evidence.map((item,index)=><p key={index}><a href={item.url} target="_blank" rel="noreferrer">{item.publisher} ↗</a> — “{item.claim}”</p>)}</div>}<span className="eyebrow">CORE ANGLE</span><p>{savedIdea.creativeBrief.coreAngle}</p></section>
          <div className="idea-brief-grid">
            <section><strong>Dampak personal · {savedIdea.creativeBrief.personalImpact.relevance}</strong><p>{savedIdea.creativeBrief.personalImpact.directImpact}</p><small>Kelompok: {savedIdea.creativeBrief.personalImpact.mostAffected}</small><small>Dasar bukti: {savedIdea.creativeBrief.personalImpact.evidenceBasis}</small></section>
            <section><strong>Emosi & gaya bahasa</strong><p>{savedIdea.creativeBrief.emotion.primary} · {savedIdea.creativeBrief.emotion.styleWords.join(", ")}</p><small>{savedIdea.creativeBrief.emotion.reason}</small></section>
          </div>
          <section><strong>Peta konflik</strong><ul><li><b>Pemicu:</b> {savedIdea.creativeBrief.conflictMap.incitingIncident}</li><li><b>Ekspektasi:</b> {savedIdea.creativeBrief.conflictMap.expectation}</li><li><b>Perkembangan:</b> {savedIdea.creativeBrief.conflictMap.development}</li><li><b>The Gap:</b> {savedIdea.creativeBrief.conflictMap.gap}</li><li><b>Payoff:</b> {savedIdea.creativeBrief.conflictMap.payoff}</li></ul></section>
          <section><strong>Open Loop</strong><p>{savedIdea.creativeBrief.openLoop}</p></section>
          <section><strong>Riset & pemeriksaan silang</strong><p>{savedIdea.creativeBrief.research.crossCheckSummary}</p><div className="research-source-list">{savedIdea.creativeBrief.research.sources.map((source,index)=><article className="research-source-item" key={source.url}><b>{index+1}. {source.publisher}</b><p>{source.title}</p><small>{source.publishedAt || "Tanggal publikasi tidak tersedia"}</small><p>{source.excerpt}</p><a href={source.url} target="_blank" rel="noreferrer">Buka sumber yang dibaca ↗</a></article>)}</div></section>
          <section><strong>Tiga opsi hook</strong>{savedIdea.creativeBrief.hooks.map((hook,index)=><p key={index}><b>{index===savedIdea.creativeBrief!.bestHookIndex?"★ Pilihan terbaik · ":""}{hook.type}:</b> {hook.text}</p>)}</section>
          <section><strong>Nilai audiens & langkah praktis</strong><p>{savedIdea.creativeBrief.audienceValue}</p><p>{savedIdea.creativeBrief.practicalValue.classification}: {savedIdea.creativeBrief.practicalValue.note}</p>{savedIdea.creativeBrief.practicalValue.steps.length>0 && <ul>{savedIdea.creativeBrief.practicalValue.steps.map((step,index)=><li key={index}>{step}</li>)}</ul>}</section>
          <section><strong>Brief untuk Penulis Narasi</strong><p>{savedIdea.creativeBrief.handoff.conflictToDevelop}</p><p><b>Emosi:</b> {savedIdea.creativeBrief.handoff.emotionalDirection}</p><p><b>Payoff wajib:</b> {savedIdea.creativeBrief.handoff.payoff}</p><p><b>Fakta dipertahankan:</b> {savedIdea.creativeBrief.handoff.factsToPreserve.join(" · ")}</p><p><b>Klaim yang harus dihindari:</b> {savedIdea.creativeBrief.handoff.claimsToAvoid.join(" · ")}</p><p><b>Open Loop yang wajib dibayar:</b> {savedIdea.creativeBrief.handoff.openLoopToPay}</p>{savedIdea.creativeBrief.handoff.verifyBeforeScript.length>0 && <p><b>Perlu diverifikasi:</b> {savedIdea.creativeBrief.handoff.verifyBeforeScript.join(" · ")}</p>}</section>
          {savedIdea.creativeBrief.warnings.length>0 && <section className="story-ai-warning"><strong>Batasan sumber & verifikasi</strong>{savedIdea.creativeBrief.warnings.map((warning,index)=><p key={index}>{warning}</p>)}</section>}
          <div className="saved-idea-actions"><button className="button-primary" onClick={onContinue}>Lanjut ke Penulis Narasi <span>→</span></button><button className="back-home" onClick={()=>onSaveIdea({...savedIdea,creativeBrief:undefined})}>Analisis ulang</button></div>
        </div>}
      </div><span className="saved-check">✓</span></section>}
      <div className="discovery-footnote"><span>ⓘ</span> Sumber tren diperbarui oleh penyedia data secara berkala dan diambil saat pencarian. Indikator yang tersedia berupa peringkat hashtag, jumlah unggahan, dan tayangan TikTok—bukan volume pencarian TikTok Search Insights. Skor 60/100 adalah ambang kualitas internal, bukan probabilitas viral. Jika tidak ada data kategori yang lolos, hasil dibiarkan kosong. Wikipedia hanya memperkaya konteks topik yang lolos dari data tren TikTok; Wikipedia tidak menentukan tren.</div>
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
type StoryDraft = { sections: StorySection[]; totalSeconds: number; title?: string; premise?: string; audiencePromise?: string; warnings?: string[]; narrativeStyle?: { modeId: string; modeLabel: string; strategyId: string; strategyLabel: string } };


type NarrativeModeId = "detective_mystery" | "object_pov" | "contrarian" | "raw_slice_of_life";
type NarrativeStrategyId = "in_media_res" | "trojan_horse" | "pov_narrative" | "contradiction_loop";
const modeStrategies: Record<NarrativeModeId, NarrativeStrategyId[]> = {
  detective_mystery: ["in_media_res", "trojan_horse"], object_pov: ["pov_narrative"],
  contrarian: ["contradiction_loop"], raw_slice_of_life: ["trojan_horse", "in_media_res"],
};
const modeLabels: Record<NarrativeModeId, string> = {
  detective_mystery: "Detective / Mystery", object_pov: "Object POV", contrarian: "Contrarian", raw_slice_of_life: "Raw Slice-of-Life",
};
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

function buildPreviewDraft(idea: Idea, totalSeconds: number): StoryDraft {
  const safeDuration = Math.max(15, Math.min(900, Math.round(totalSeconds || 120)));
  const weights = previewSectionWeights;
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  let elapsed = 0;
  const sections = previewSectionWeights.map((weight, index) => {
    const duration = index === previewSectionWeights.length - 1
      ? safeDuration - elapsed
      : Math.max(1, Math.round(safeDuration * weight / totalWeight));
    elapsed += duration;
    const subject = idea.title;
    const hook = idea.hook || subject;
    const summary = idea.summary || subject;
    const scripts = [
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

function StoryEngine({ idea, initialRecord, onBack, onHome, onLibrary, onDirector }: { idea: Idea; initialRecord: ScriptRecord | null; onBack: () => void; onHome: () => void; onLibrary: () => void; onDirector: (script: string, duration: number) => void }) {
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
  function formatScriptTime(seconds: number) {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
    const remainder = Math.floor(seconds % 60).toString().padStart(2, "0");
    return minutes + ":" + remainder;
  }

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
  async function reviseWholeScript() {
    if (!revisionInstruction.trim() || isGenerating || !fullScript.trim()) return;
    setIsGenerating(true); setAiError(""); setApproved(false);
    try {
      const response = await fetch("/api/story-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "revise-script", idea, durationSeconds: draft.totalSeconds, targetAudience, currentDraft: draft, currentScript: fullScript, revisionInstruction }) });
      const payload = await response.json() as { script?: string; sections?: StorySection[]; totalSeconds?: number; error?: string };
      if (!response.ok || !payload.script || !payload.sections || payload.sections.length !== 5) throw new Error(payload.error || "AI belum berhasil merevisi naskah dan struktur fasenya.");
      setDraft((current) => ({ ...current, sections: payload.sections!, totalSeconds: payload.totalSeconds || current.totalSeconds })); setScriptOverride(null); setRevisionInstruction(""); setIsEditing(false);
    } catch (error) { setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi Penulis Narasi."); }
    finally { setIsGenerating(false); }
  }
  function startManualEdit() { setRevisionText(fullScript); setIsEditing(true); setRevisionInstruction(""); }
  function saveManualEdit() {
    if (!revisionText.trim()) return;
    setScriptOverride(revisionText.trim()); setApproved(false); setIsEditing(false);
  }
  return <div className="workspace-page story-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onLibrary}>Riwayat Naskah</button><button className="back-home" onClick={onBack}>← Kembali ke ide</button></div></div></header>
    <main className="wrap story-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>01 · Pencari Ide</button><span>/</span><strong>02 · Penulis Narasi</strong></div>
      <section className="story-intro"><div><span className="eyebrow">FASE 2 · PENULIS NARASI</span><h1>Pengetahuan jadi cerita.<br /><em>Mudah dipahami.</em></h1><p>AI mengembangkan ide terpilih menjadi narasi edukasi atau motivasi yang ringan, akurat, relevan, dan membangun. Kerangka storytelling bekerja di balik layar.</p></div><div className="story-duration"><strong>{Math.floor(draft.totalSeconds / 60) > 0 ? Math.floor(draft.totalSeconds / 60) + "m" : draft.totalSeconds + "s"}</strong><span>TARGET</span><small>DURASI NASKAH</small></div></section>
      <section className="story-source-card"><div><span className="eyebrow">IDE TERPILIH DARI PENCARI IDE</span><h2>{idea.creativeBrief?.workingTitle || idea.title}</h2><p>{idea.creativeBrief?.coreAngle || idea.summary}</p>{idea.creativeBrief && <p><strong>Arah emosi:</strong> {idea.creativeBrief.emotion.primary} · {idea.creativeBrief.emotion.styleWords.join(", ")}. <strong>Open Loop:</strong> {idea.creativeBrief.openLoop}</p>}<div className="story-source-meta">{idea.sourceType === "news" ? <><span>Berita · {idea.source}</span><span>{idea.publishedAt ? new Date(idea.publishedAt).toLocaleDateString("id-ID") : "Tanggal tidak tersedia"}</span></> : idea.sourceType === "api" ? <><span>Referensi API · {idea.source}</span><span>Materi inspirasi, perlu verifikasi</span></> : <><span>{idea.hashtag || idea.category}</span><span>Skor tren {idea.score}/100</span>{idea.trendPeriod && <span>Data {idea.trendPeriod}</span>}</>}</div></div></section>
      <section className="story-duration-control"><div><label htmlFor="story-duration-input">Target durasi video</label><p>Default 120 detik. Durasi dapat diubah sesuai kebutuhan cerita.</p></div><div className="story-duration-options"><label className="story-audience-field" htmlFor="story-audience-input"><span>Target audiens</span><input id="story-audience-input" type="text" maxLength={160} value={targetAudience} onChange={(event) => setTargetAudience(event.target.value)} placeholder="Contoh: mahasiswa, pekerja kantoran, pemula keuangan" /></label><label className="story-style-field"><span>Gaya narasi</span><select aria-label="Gaya narasi" value={narrativeModeChoice} onChange={(event) => setNarrativeModeChoice(event.target.value)}><option value="auto">Otomatis · Randomizer</option><option value="detective_mystery">Detective / Mystery</option><option value="object_pov">Object POV</option><option value="contrarian">Contrarian</option><option value="raw_slice_of_life">Raw Slice-of-Life</option></select></label><label className="story-style-field"><span>Strategi narasi</span><select aria-label="Strategi narasi" value={narrativeStrategyChoice} onChange={(event) => setNarrativeStrategyChoice(event.target.value)}><option value="auto">Otomatis · sesuai gaya</option><option value="in_media_res">In Media Res</option><option value="trojan_horse">Trojan Horse</option><option value="pov_narrative">POV Narrative</option><option value="contradiction_loop">Contradiction Loop</option></select></label><select id="story-duration-input" value={duration} onChange={(event) => setDuration(event.target.value)}><option value="30">30 detik</option><option value="45">45 detik</option><option value="60">60 detik</option><option value="90">90 detik</option><option value="120">120 detik (default)</option><option value="150">2 menit 30 detik</option><option value="180">3 menit</option><option value="240">4 menit</option><option value="300">5 menit</option><option value="custom">Durasi khusus</option></select>{duration === "custom" && <input aria-label="Durasi khusus dalam detik" type="number" min="15" max="900" value={customSeconds} onChange={(event) => setCustomSeconds(Math.max(15, Math.min(900, Number(event.target.value) || 15)))} />}<button className="button-primary" onClick={generateStory} disabled={isGenerating}>{isGenerating ? "AI sedang menulis..." : aiGenerated ? "Generate ulang naskah ↻" : "Generate naskah dengan AI ✦"}</button></div></section>
      {!aiGenerated && <section className="story-preview-notice"><div><strong>Naskah belum dibuat</strong><p>Pilih Generate naskah dengan AI. Sistem akan menjelaskan ide terpilih melalui lima segmen narasi edukasi atau motivasi yang tersambung dan tersimpan untuk tahap berikutnya.</p></div></section>}
      {aiGenerated && <section className="story-preview-notice story-ai-success"><div><strong>Naskah berhasil dibuat oleh AI</strong><p>Model: Cloudflare Workers AI. Gaya: {draft.narrativeStyle?.modeLabel || "otomatis"} · Strategi: {draft.narrativeStyle?.strategyLabel || "otomatis"}. Naskah disajikan sebagai satu manuskrip utuh dan tetap berupa draft sampai kamu menyetujuinya.</p></div></section>}
      {aiError && <section className="story-ai-error" role="alert"><strong>Penulis Narasi:</strong> {aiError}</section>}
      
      {aiGenerated && draft.warnings && draft.warnings.length > 0 && <section className="story-ai-warning"><strong>Catatan kualitas &amp; verifikasi</strong>{draft.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
      <section className="story-manuscript-panel">
        <div className="story-manuscript-heading"><div><span className="eyebrow">NASKAH EDUKASI · SEGMEN & TIMESTAMP</span><h2>{aiGenerated && draft.title ? draft.title : "Satu cerita utuh"}</h2><p>{aiGenerated ? "Naskah dan revisi tersimpan otomatis di Riwayat Naskah." : "Belum ada naskah. Generate untuk mulai menulis."}</p><small className="save-indicator">{saveState === "saving" ? "◌ Menyimpan..." : saveState === "saved" ? "✓ Tersimpan di browser ini" : saveState === "error" ? "⚠ Gagal menyimpan — periksa ruang penyimpanan browser" : "Menunggu naskah dibuat"}</small></div><button className="back-home" onClick={startManualEdit} disabled={!aiGenerated || isGenerating}>Edit naskah ✎</button></div>
        {isEditing ? <div className="story-revision-editor"><label htmlFor="whole-script-edit">Naskah lengkap</label><textarea id="whole-script-edit" rows={18} value={revisionText} onChange={(event) => setRevisionText(event.target.value)} /><div><button className="back-home" onClick={() => setIsEditing(false)}>Batal</button><button className="button-primary" onClick={saveManualEdit} disabled={!revisionText.trim()}>Simpan perubahan</button></div></div> : aiGenerated ? <div className="story-manuscript-text"><article className="story-script-segment"><div className="story-script-segment-heading"><strong>NASKAH UTUH · VO</strong><span>{formatScriptTime(0)}–{formatScriptTime(draft.totalSeconds)}</span></div><h3>Narasi Voiceover (VO)</h3>{fullScript.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</article></div> : <div className="empty-state">Naskah AI akan muncul di sini setelah proses generate berhasil.</div>}
        {aiGenerated && <details className="script-version-history"><summary>Riwayat versi ({versions.length})</summary><div className="script-version-list">{[...versions].reverse().map((version, index) => <article className="script-version-item" key={version.id}><div><strong>{version.label}</strong><small>{new Date(version.createdAt).toLocaleString("id-ID")} · Versi {versions.length - index}</small><p>{version.script.slice(0, 180)}{version.script.length > 180 ? "…" : ""}</p></div><button className="back-home" onClick={() => restoreVersion(version)}>Pulihkan versi</button></article>)}</div></details>}
      </section>
      <section className="story-revision-panel"><div><span className="eyebrow">REVISI NASKAH</span><h2>Perkuat keseluruhan cerita</h2><p>Minta AI memperbaiki alur, konflik, emosi, rasa penasaran, atau penutup tanpa menampilkan teknik internal.</p></div><textarea aria-label="Instruksi revisi naskah" rows={3} disabled={!aiGenerated || isGenerating} value={revisionInstruction} onChange={(event) => setRevisionInstruction(event.target.value)} placeholder="Contoh: buat pembukaan lebih mengejutkan, konflik lebih kuat, dan penutup lebih memuaskan." /><button className="button-primary" onClick={reviseWholeScript} disabled={!aiGenerated || isGenerating || revisionInstruction.trim().length < 5}>{isGenerating ? "AI sedang merevisi..." : "Revisi naskah dengan AI ✦"}</button></section>
      <section className="story-engine-footer"><div><span className="eyebrow">REVIEW & APPROVAL</span><h2>{approved ? "Naskah disetujui" : "Tinjau naskah sebelum lanjut"}</h2><p>Status persetujuan ikut tersimpan otomatis di Riwayat Naskah. Persetujuan belum mengirim naskah ke AI berikutnya.</p></div><div className="story-approval-actions"><button className="back-home" onClick={() => setApproved(false)}>Tandai perlu revisi</button><button className="button-primary" onClick={() => setApproved(true)} disabled={!aiGenerated || isGenerating}>Setujui naskah ✓</button><button className="button-primary" onClick={() => onDirector(fullScript, draft.totalSeconds)} disabled={!aiGenerated || !approved || isGenerating || !Number.isFinite(draft.totalSeconds) || draft.totalSeconds < 15 || draft.totalSeconds > 900}>Lanjut ke AI Director Engine →</button></div></section>
      <p className="story-scope-note">Ruang lingkup Penulis Narasi: menulis naskah edukasi dan motivasi berdasarkan ide terpilih saja. VO, visual produksi, storyboard, sound, editing, dan rendering ditangani tahap AI berikutnya.</p>
    </main>
  </div>;
}



type DirectorScene = { sceneNumber: number; phase: number; durationSeconds: number; voText: string; intent: string; visualStrategy: string; focus: string; pacing: "Cepat" | "Sedang" | "Melambat" | "Jeda Tahan" };
function DirectorEngine({ script, duration, idea, onBack, onHome }: { script: string; duration: number; idea: Idea; onBack: () => void; onHome: () => void }) {
  const [scenes, setScenes] = useState<DirectorScene[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");
  const [integrity, setIntegrity] = useState(false);
  async function generate() {
    if (isGenerating || !script.trim()) return;
    setIsGenerating(true); setError(""); setIntegrity(false); setScenes([]);
    try {
      const response = await fetch("/api/director-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ script, durationSeconds: duration, ideaTitle: idea.title }) });
      const payload = await response.json() as { scenes?: DirectorScene[]; error?: string; integrityVerified?: boolean };
      if (!response.ok || !Array.isArray(payload.scenes)) throw new Error(payload.error || "Director Engine belum berhasil menyusun scene breakdown.");
      setScenes(payload.scenes); setIntegrity(Boolean(payload.integrityVerified));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Tidak dapat menghubungi AI Director Engine."); }
    finally { setIsGenerating(false); }
  }
  const total = scenes.reduce((sum, scene) => sum + Math.round(scene.durationSeconds * 10), 0) / 10;
  const sceneCountMin = Math.min(18, duration);
  const sceneCountMax = Math.min(24, duration);
  return <div className="workspace-page director-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke Naskah</button><button className="back-home" onClick={onHome}>Beranda</button></div></div></header>
    <main className="wrap director-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>02 · Narration Engine</button><span>/</span><strong>03 · AI Director Engine</strong></div>
      <section className="director-intro"><div><span className="eyebrow">PHASE 03 · AI DIRECTOR ENGINE</span><h1>Atur perhatian.<br /><em>Bangun ketegangan.</em></h1><p>Terjemahkan naskah VO menjadi arahan psikologis dan alur perhatian penonton. Director menentukan apa yang harus dirasakan dan diperhatikan — bukan detail gambar atau teknik kamera.</p></div><div className="director-mark">03<span>DIRECTOR</span></div></section>
      <section className="director-source-panel"><div className="director-panel-heading"><div><span className="eyebrow">INPUT DARI FASE 02</span><h2>{idea.title}</h2><p>Naskah sumber dikunci. Director hanya boleh membagi teks persis menjadi potongan VO.</p></div><span className="director-duration">{duration} DETIK</span></div><div className="director-source-meta"><span>Durasi sumber: {duration} detik</span><span>{script.trim().split(/\s+/).filter(Boolean).length} kata</span><span>Zero-Edit Rule aktif</span></div><details className="director-script-preview"><summary>Lihat naskah sumber yang dikunci</summary><p>{script}</p></details></section>
      <section className="director-framework-grid">
        <article><span>01</span><h3>Hitchcock</h3><p>Pengaturan informasi, suspense, kontras visual, dan bukti visual yang relevan.</p></article>
        <article><span>02</span><h3>Spielberg</h3><p>Eye-trace vertikal 9:16, human scale, empati, dan kontrol tempo emosional.</p></article>
        <article><span>03</span><h3>Batas tugas</h3><p>Tanpa istilah teknis kamera atau detail komposisi. Itu milik fase berikutnya.</p></article>
      </section>
      <section className="director-generate-panel"><div><span className="eyebrow">SCENE BREAKDOWN · {duration} SECONDS</span><h2>{sceneCountMin}–{sceneCountMax} adegan yang punya tujuan</h2><p>Setiap scene mempertahankan potongan VO asli, tujuan psikologis, strategi perhatian, fokus utama, dan pacing.</p></div><button className="button-primary" onClick={generate} disabled={isGenerating || !script.trim()}>{isGenerating ? "Director sedang menganalisis..." : scenes.length ? "Buat ulang scene breakdown ↻" : "Generate Scene Breakdown ✦"}</button></section>

      {error && <div className="director-error" role="alert">{error}</div>}
      {scenes.length > 0 && <><section className="director-result-heading"><div><span className="eyebrow">HASIL ANALISIS SUTRADARA</span><h2>{scenes.length} scene · {total} detik</h2><p>{integrity ? "✓ Pemeriksaan Zero-Edit Rule lulus: seluruh potongan VO sama persis dan berurutan dengan naskah sumber." : "Pemeriksaan integritas teks belum terkonfirmasi."}</p></div><span className="director-integrity">{integrity ? "TEXT LOCK VERIFIED" : "CHECK REQUIRED"}</span></section><section className="director-scene-list">{scenes.map((scene) => <article className="director-scene-card" key={scene.sceneNumber}><div className="director-scene-top"><strong>SCENE {String(scene.sceneNumber).padStart(2,"0")}</strong><span>Babak {scene.phase}</span><span>{Number.isInteger(scene.durationSeconds) ? scene.durationSeconds : scene.durationSeconds.toFixed(1)} detik</span></div><div className="director-vo"><small>POTONGAN NARASI VO · TEKS ASLI</small><p>“{scene.voText}”</p></div><div className="director-scene-fields"><div><small>TUJUAN ADEGAN · DIRECTOR'S INTENT</small><p>{scene.intent}</p></div><div><small>STRATEGI VISUAL · HITCHCOCK / SPIELBERG</small><p>{scene.visualStrategy}</p></div><div><small>FOKUS & EYE-TRACE</small><p>{scene.focus}</p></div><div><small>PACING</small><p><b>{scene.pacing}</b></p></div></div></article>)}</section><section className="director-handoff-note"><strong>Siap untuk Fase 04 — Storyboard Engine</strong><p>Output ini menetapkan tujuan psikologis, strategi perhatian, fokus, dan tempo. Detail gambar, komposisi, shot, serta teknik kamera tetap menjadi tanggung jawab engine berikutnya.</p></section></>}
    </main>
  </div>;
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [savedIdea, setSavedIdea] = useState<Idea | null>(null);
  const [selectedScript, setSelectedScript] = useState<ScriptRecord | null>(null);
  const [directorSource, setDirectorSource] = useState<{ script: string; duration: number; idea: Idea } | null>(null);
  function startDiscovery() { setPage("ideas"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function openLibrary() { setPage("library"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function chooseIdea(idea: Idea) { setSavedIdea(idea); setSelectedScript(null); }
  function continueToStory() { if (savedIdea) { setSelectedScript(null); setPage("story"); window.scrollTo({ top: 0, behavior: "smooth" }); } }
  function openSavedScript(record: ScriptRecord) { setSelectedScript(record); setSavedIdea(record.idea as Idea); setPage("story"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function goHome() { setPage("home"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (page === "home") return <HomePage onStart={startDiscovery} onLibrary={openLibrary} />;
  if (page === "library") return <ScriptLibrary onHome={goHome} onOpen={openSavedScript} />;
  if (page === "director" && directorSource) return <DirectorEngine script={directorSource.script} duration={directorSource.duration} idea={directorSource.idea} onBack={() => setPage("story")} onHome={goHome} />;
  if (page === "story" && savedIdea) return <StoryEngine key={selectedScript?.id || savedIdea.id} idea={savedIdea} initialRecord={selectedScript} onBack={() => { setPage("ideas"); window.scrollTo({ top: 0, behavior: "smooth" }); }} onHome={goHome} onLibrary={openLibrary} onDirector={(script, duration) => { setDirectorSource({ script, duration, idea: savedIdea }); setPage("director"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />;
  return <IdeaDiscovery onHome={goHome} onSaveIdea={chooseIdea} onContinue={continueToStory} onLibrary={openLibrary} savedIdea={savedIdea} />;
}

