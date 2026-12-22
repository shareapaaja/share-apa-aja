import { useMemo, useState } from "react";

type Page = "home" | "ideas" | "story";
type Category = { slug: string; name: string; icon: string; description: string; coverage: string };
type Idea = { id: string; title: string; hook: string; summary: string; format: string; score: number; reason: string; category: string; sourceType?: "trend" | "news"; publishedAt?: string; source?: string; sourceUrl?: string; evidenceUrl?: string; hashtag?: string; posts?: number; views?: number; rank?: number; trendPeriod?: string; checkedAt?: string; strongTrend?: boolean; contextSource?: string; contextUrl?: string; subcategories?: string[] };

const categories: Category[] = [
  { slug: "edukasi", name: "Edukasi", icon: "✳", description: "Pengetahuan, penjelasan, dan hal baru yang mudah dipahami.", coverage: "19 subkategori" },
  { slug: "teknologi", name: "Teknologi", icon: "⌘", description: "Gadget, AI, aplikasi, internet, dan inovasi digital.", coverage: "Cakupan luas" },
  { slug: "sains", name: "Sains", icon: "⚗", description: "Fenomena alam, eksperimen, ruang angkasa, dan penemuan.", coverage: "Cakupan luas" },
  { slug: "sejarah", name: "Sejarah", icon: "⌛", description: "Peristiwa, tokoh, tempat, dan kisah dari masa lalu.", coverage: "Terkurasi" },
  { slug: "alam", name: "Alam & Lingkungan", icon: "❋", description: "Bumi, cuaca, ekosistem, dan isu lingkungan.", coverage: "Terkurasi" },
  { slug: "hewan", name: "Hewan", icon: "♧", description: "Satwa, perilaku unik, habitat, dan konservasi.", coverage: "Cakupan luas" },
  { slug: "kesehatan", name: "Kesehatan", icon: "✚", description: "Kebiasaan sehat dan pengetahuan kesehatan umum.", coverage: "Terkurasi" },
  { slug: "finansial", name: "Finansial", icon: "◈", description: "Literasi keuangan, ekonomi, dan pengelolaan uang.", coverage: "Terkurasi" },
  { slug: "gaming", name: "Gaming", icon: "▣", description: "Game, update, strategi, dan budaya gaming.", coverage: "Cakupan luas" },
  { slug: "olahraga", name: "Olahraga", icon: "◎", description: "Sepak bola, atlet, kompetisi, dan cerita olahraga.", coverage: "Cakupan luas" },
  { slug: "budaya", name: "Budaya", icon: "❖", description: "Tradisi, bahasa, kebiasaan, dan budaya populer.", coverage: "Terkurasi" },
  { slug: "kuliner", name: "Kuliner", icon: "♨", description: "Makanan, asal-usul hidangan, dan cerita di balik rasa.", coverage: "Cakupan luas" },
  { slug: "travel", name: "Travel", icon: "⌖", description: "Destinasi, tempat tersembunyi, dan kisah perjalanan.", coverage: "Terkurasi" },
  { slug: "misteri", name: "Kisah & Misteri", icon: "◉", description: "Misteri sejarah, fenomena, dan kisah penuh tanda tanya.", coverage: "Terkurasi" },
];

const educationTopics = [
  "Sains populer", "Sejarah dunia", "Sejarah Indonesia", "Geografi", "Astronomi", "Teknologi",
  "Psikologi umum", "Ekonomi dasar", "Literasi keuangan", "Biologi", "Fisika", "Kimia",
  "Matematika", "Bahasa dan linguistik", "Budaya dunia", "Lingkungan", "Hewan", "Kesehatan umum", "Fakta sehari-hari",
];

const workflow = [
  { number: "01", icon: "✳", title: "Temukan Ide", text: "Gali topik dan pilih sudut cerita yang paling kuat." },
  { number: "02", icon: "✎", title: "Bangun Cerita", text: "Susun hook, konflik, alur, dan payoff yang jelas." },
  { number: "03", icon: "▤", title: "Rancang Storyboard", text: "Ubah cerita menjadi scene, shot, dan arahan visual." },
  { number: "04", icon: "◈", title: "Siapkan Produksi", text: "Lengkapi moodboard, editing blueprint, dan sound blueprint." },
  { number: "05", icon: "✓", title: "QC & Handoff", text: "Tinjau konsistensi lalu serahkan paket siap produksi." },
];

function Brand({ onClick }: { onClick: () => void }) {
  return <button className="brand" onClick={onClick} aria-label="Share Apa Aja, kembali ke Beranda">
    <span className="brand-mark">S</span><span className="brand-copy"><strong>SHARE APA AJA</strong><small>CREATIVE PRE-PRODUCTION STUDIO</small></span>
  </button>;
}

function HomePage({ onStart }: { onStart: () => void }) {
  return <main className="home-page">
    <header className="home-nav wrap">
      <Brand onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} />
      <nav aria-label="Navigasi utama">
        <a href="#beranda">Beranda</a><a href="#alur">Cara Kerja</a><a href="#studio">Studio</a>
      </nav>
      <button className="nav-cta" onClick={onStart}>Mulai Cari Ide <span>↗</span></button>
    </header>

    <section className="hero wrap" id="beranda">
      <div className="hero-copy">
        <span className="eyebrow"><i /> TIKTOK-FIRST CREATIVE STUDIO</span>
        <p className="hero-brandline">SHARE APA AJA <span>— Creative Pre-Production Studio</span></p>
        <h1>Dari ide sederhana,<br /><em>jadi cerita yang kuat.</em></h1>
        <p className="hero-description">Temukan ide, bangun cerita, dan siapkan seluruh kebutuhan pra-produksi video pendek dalam satu alur kerja kreatif yang terarah.</p>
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
        <div className="float-chip chip-top">✳ Six creative engines</div><div className="float-chip chip-bottom">◈ Production-ready handoff</div>
      </div>
    </section>

    <section className="section wrap" id="studio">
      <div className="section-heading"><span className="eyebrow">ONE CONNECTED WORKSPACE</span><h2>Bukan sekadar mencari ide.</h2><p>Setiap tahap saling terhubung. Hasil akhirnya adalah paket pra-produksi yang bisa ditinjau dan diedit.</p></div>
      <div className="feature-grid">
        <article className="feature-card feature-main"><span className="feature-index">01 / START HERE</span><div className="feature-icon">✳</div><h3>Idea Discovery</h3><p>Temukan topik, sudut pembuka, dan peluang cerita sebelum masuk ke penulisan naskah.</p><button onClick={onStart}>Jelajahi ide <b>→</b></button><span className="feature-watermark">01</span></article>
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

function IdeaDiscovery({ onHome, onSaveIdea, onContinue, savedIdea }: { onHome: () => void; onSaveIdea: (idea: Idea) => void; onContinue: () => void; savedIdea: Idea | null }) {
  const [categoryQuery, setCategoryQuery] = useState("");
  const [topicQuery, setTopicQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState("");
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [newsIdeas, setNewsIdeas] = useState<Idea[]>([]);
  const [newsError, setNewsError] = useState("");
  const [newsSourceStatus, setNewsSourceStatus] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [sourceError, setSourceError] = useState("");

  const visibleCategories = useMemo(() => {
    const query = categoryQuery.trim().toLocaleLowerCase("id-ID");
    return query ? categories.filter((item) => (item.name + " " + item.description).toLocaleLowerCase("id-ID").includes(query)) : categories;
  }, [categoryQuery]);

  function chooseCategory(category: Category) {
    setSelectedCategory(category);
    setSelectedSubcategory(category.slug === "edukasi" ? "Fakta sehari-hari" : "");
    setIdeas([]);
    setNewsIdeas([]); setNewsError(""); setNewsSourceStatus("");
    setHasSearched(false);
  }

  async function discover() {
    if (!selectedCategory || isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)) return;
    setIsSearching(true); setHasSearched(false); setSourceError(""); setNewsError(""); setNewsSourceStatus(""); setIdeas([]); setNewsIdeas([]);
    const focus = topicQuery.trim().toLocaleLowerCase("id-ID");
    const trendTask = fetch(`/api/idea-trends?category=${encodeURIComponent(selectedCategory.slug)}`, { cache: "no-store" })
      .then(async response => { const type = response.headers.get("content-type") || ""; if (!type.includes("application/json")) { const body = (await response.text()).slice(0, 160); throw new Error(`Endpoint tren tidak mengembalikan JSON (HTTP ${response.status}). ${body.startsWith("<") ? "Server mengirim HTML, bukan data API." : ""}`); } const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Sumber tren TikTok sedang tidak tersedia."); return payload; });
    const newsTask = fetch(`/api/idea-news?category=${encodeURIComponent(selectedCategory.slug)}`, { cache: "no-store" })
      .then(async response => { const type = response.headers.get("content-type") || ""; if (!type.includes("application/json")) { const body = (await response.text()).slice(0, 160); throw new Error(`Endpoint berita tidak mengembalikan JSON (HTTP ${response.status}). ${body.startsWith("<") ? "Server mengirim HTML, bukan data API." : ""}`); } const payload = await response.json(); if (!response.ok) throw new Error(payload.error || "Sumber berita sedang tidak tersedia."); return payload; });
    const [trendResult, newsResult] = await Promise.allSettled([trendTask, newsTask]);
    if (trendResult.status === "fulfilled") {
      const payload = trendResult.value;
      const matchingIdeas = (payload.ideas || []).filter((item: any) => item.score >= 60)
        .filter((item: any) => selectedCategory.slug !== "edukasi" || item.subcategories?.includes(selectedSubcategory))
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
      setNewsSourceStatus(`${succeeded.length} sumber aktif${succeeded.length ? `: ${succeeded.join(", ")}` : ""}${failed.length ? ` · ${failed.length} sumber gagal: ${failed.join(", ")}` : ""}`);
      const articles = (payload.news || []).filter((item: any) => !focus || (item.title + " " + item.summary).toLocaleLowerCase("id-ID").includes(focus))
        .map((item: any, index: number) => ({ id: "news-" + selectedCategory.slug + "-" + index,
          title: item.title, hook: "Apa hal paling penting yang perlu dipahami dari kabar ini?",
          summary: item.summary || "Buka sumber asli untuk membaca konteks lengkap berita ini.", format: "Berita · explainer",
          score: 0, reason: `Relevansi kategori ${item.relevanceScore ?? "terverifikasi"} · sumber ${item.source}.`, category: selectedCategory.name,
          sourceType: "news" as const, source: item.source, sourceUrl: item.sourceUrl, evidenceUrl: item.url,
          publishedAt: item.publishedAt, checkedAt: payload.fetchedAt }));
      setNewsIdeas(articles);
      if (!articles.length) setNewsError("Belum ada artikel yang cocok pada sumber berita kategori ini. Coba refresh atau hapus topik khusus.");
    } else { setNewsError(newsResult.reason instanceof Error ? newsResult.reason.message : "Data berita tidak dapat diakses."); setNewsSourceStatus("Status sumber tidak tersedia karena endpoint berita gagal."); }
    setHasSearched(true); setIsSearching(false);
  }

  return <div className="workspace-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onHome}>← Beranda</button></div></div></header>
    <main className="wrap discovery-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><strong>01 · Idea Discovery</strong></div>
      <section className="discovery-intro"><div><span className="eyebrow">PHASE 01 · IDEA DISCOVERY</span><h1>Mulai dari ide<br /><em>yang punya cerita.</em></h1><p>Pilih kategori, tentukan fokus topik, lalu temukan beberapa arah cerita untuk dikembangkan menjadi konten video pendek.</p></div><div className="intro-mark">01<span>IDEA</span></div></section>

      <section className="discovery-panel">
        <div className="panel-heading"><div><span className="eyebrow">STEP 01 / CHOOSE A CATEGORY</span><h2>Pilih kategori konten</h2><p>Mulai dari bidang yang kamu minati. Kamu bisa mencari kategori lewat kolom di bawah.</p></div><span className="panel-count">14 KATEGORI</span></div>
        <label className="field-label" htmlFor="category-search">Cari kategori</label>
        <div className="search-field"><span>⌕</span><input id="category-search" value={categoryQuery} onChange={(e) => setCategoryQuery(e.target.value)} placeholder="Contoh: teknologi, hewan, edukasi..." /><kbd>⌘ K</kbd></div>
        <div className="category-grid">{visibleCategories.map((category) => <button key={category.slug} className={selectedCategory?.slug === category.slug ? "category-card selected" : "category-card"} onClick={() => chooseCategory(category)}><span className="category-icon">{category.icon}</span><strong>{category.name}</strong><small>{category.description}</small><em>{category.coverage}</em></button>)}</div>
        {visibleCategories.length === 0 && <div className="empty-state">Kategori tidak ditemukan. Coba kata kunci lain.</div>}
      </section>

      {selectedCategory && <section className="selection-panel">
        <div className="selection-title"><div><span className="eyebrow">STEP 02 / REFINE YOUR DIRECTION</span><h2>Perjelas arah pencarian</h2><p>Kategori terpilih: <strong>{selectedCategory.name}</strong></p></div><span className="selected-icon">{selectedCategory.icon}</span></div>
        {selectedCategory.slug === "edukasi" && <div className="subcategory-area"><div className="subcat-heading"><strong>Subkategori Edukasi</strong><span>{educationTopics.length} pilihan</span></div><div className="subcategory-list">{educationTopics.map((topic) => <button key={topic} className={selectedSubcategory === topic ? "subcat-chip active" : "subcat-chip"} onClick={() => { setSelectedSubcategory(topic); setIdeas([]); setHasSearched(false); }}>{topic}</button>)}</div></div>}
        <label className="field-label" htmlFor="topic-query">Topik khusus <span>Opsional</span></label>
        <div className="search-field topic-field"><span>✳</span><input id="topic-query" value={topicQuery} onChange={(e) => setTopicQuery(e.target.value)} placeholder="Contoh: fakta luar angkasa, sejarah sepak bola..." /><button onClick={() => setTopicQuery("")} disabled={!topicQuery}>Bersihkan</button></div>
        <div className="discovery-action"><span>{selectedSubcategory && selectedCategory.slug === "edukasi" ? `Fokus: ${selectedSubcategory}` : `Kategori: ${selectedCategory.name}`} · Tren TikTok terverifikasi + berita multi-sumber</span><button className="button-primary" onClick={discover} disabled={isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)}>{isSearching ? "Mencari tren TikTok & berita multi-sumber..." : "Cari Ide ↗"}</button></div>
      </section>}

      {isSearching && <div className="search-state"><span className="spinner" /> Mengambil data tren TikTok dan artikel dari berbagai penerbit...</div>}
      {hasSearched && <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">TREND-BASED IDEA DISCOVERY</span><h2>{ideas.length} ide tren ditemukan</h2><p>Hanya tren TikTok Indonesia dengan skor minimal 60/100 yang ditampilkan. Maksimal 5 ide; jumlah mengikuti data valid. {lastUpdated ? `Data diambil: ${lastUpdated}` : ""}</p></div><button className="text-button" onClick={discover}>↻ Refresh</button></div>
        {sourceError && <div className="empty-state">{sourceError}</div>}
        {ideas.map((idea, index) => <article className="idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">IDE 0{index + 1}</span><span className="format-tag">TREND TIKTOK · {idea.hashtag}</span>{idea.strongTrend && <span className="format-tag">🔥 SKOR TREN KUAT</span>}<span className="opportunity-score">{idea.score}/100</span></div><h3>{idea.title}</h3><p className="idea-hook"><strong>Hook</strong>{idea.hook}</p><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>DATA TREN</span>{idea.source} · {idea.reason} · Diperiksa {idea.checkedAt}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Buka laporan ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Bukti data ↗</a>{idea.contextUrl && <a href={idea.contextUrl} target="_blank" rel="noreferrer">{idea.contextSource || "Referensi pendukung"} ↗</a>}<span>{idea.views?.toLocaleString("id-ID")} tayangan</span><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}

      {hasSearched && <section className="results-panel news-results-panel"><div className="results-heading"><div><span className="eyebrow">BERITA & IDE TERBARU</span><h2>{newsIdeas.length} artikel ditemukan</h2><p>Maksimal 7 berita terbaik yang lolos pemeriksaan relevansi kategori, kebaruan, dan deduplikasi dari beberapa penerbit. Berita populer tidak otomatis berarti viral di TikTok.</p></div><span className="format-tag">MULTI-SUMBER</span></div>{newsSourceStatus && <p className="source-status">{newsSourceStatus}</p>}
        {newsError && <div className="empty-state">{newsError}</div>}
        {newsIdeas.map((idea, index) => <article className="idea-card news-idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">BERITA {String(index + 1).padStart(2,"0")}</span><span className="format-tag">{idea.source}</span></div><h3>{idea.title}</h3><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>DITERBITKAN</span>{idea.publishedAt ? new Date(idea.publishedAt).toLocaleString("id-ID") : "Tanggal tidak disediakan sumber"} · Diambil {idea.checkedAt ? new Date(idea.checkedAt).toLocaleString("id-ID") : "baru saja"}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Feed sumber ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Baca artikel asli ↗</a><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}
      {savedIdea && <section className="saved-idea-panel"><div><span className="eyebrow">IDE DIPILIH · TERSIMPAN DI SESI INI</span><h2>{savedIdea.title}</h2><p>Ide ini siap menjadi input untuk AI Story Engine.</p><div className="saved-idea-actions"><button className="button-primary" onClick={onContinue}>Lanjut ke AI Story Engine <span>→</span></button></div></div><span className="saved-check">✓</span></section>}
      <div className="discovery-footnote"><span>ⓘ</span> Sumber tren diperbarui oleh penyedia data secara berkala dan diambil saat pencarian. Skor 60/100 adalah ambang kualitas internal, bukan probabilitas viral. Jika tidak ada data kategori yang lolos, hasil dibiarkan kosong.</div>
    </main>
  </div>;
}


const previewSectionWeights = [10, 20, 40, 15, 15];

type StorySection = { id: string; title?: string; duration: number; script: string; narrative: string; transition: string; subBeats: Array<{ id: string; label: string; duration: number }> };
type StoryDraft = { sections: StorySection[]; totalSeconds: number; title?: string; premise?: string; audiencePromise?: string; warnings?: string[] };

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

function StoryEngine({ idea, onBack, onHome }: { idea: Idea; onBack: () => void; onHome: () => void }) {
  const [duration, setDuration] = useState("120");
  const [customSeconds, setCustomSeconds] = useState(120);
  const [draft, setDraft] = useState<StoryDraft>(() => buildPreviewDraft(idea, 120));
  const [scriptOverride, setScriptOverride] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [revisionText, setRevisionText] = useState("");
  const [revisionInstruction, setRevisionInstruction] = useState("");
  const [approved, setApproved] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(false);
  const [aiError, setAiError] = useState("");
  const fullScript = aiGenerated ? (scriptOverride ?? draft.sections.map((section) => section.script).join("\n\n")) : "";

  async function generateStory() {
    const seconds = duration === "custom" ? customSeconds : Number(duration);
    if (!Number.isFinite(seconds) || seconds < 15 || seconds > 900 || isGenerating) return;
    setIsGenerating(true); setAiError(""); setApproved(false);
    try {
      const response = await fetch("/api/story-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "generate", idea, durationSeconds: seconds }) });
      const payload = await response.json() as { draft?: StoryDraft; error?: string };
      if (!response.ok || !payload.draft) throw new Error(payload.error || "AI belum berhasil membuat naskah. Coba lagi.");
      setDraft(payload.draft); setScriptOverride(null); setAiGenerated(true); setIsEditing(false);
    } catch (error) { setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi AI Story Engine."); }
    finally { setIsGenerating(false); }
  }
  async function reviseWholeScript() {
    if (!revisionInstruction.trim() || isGenerating || !fullScript.trim()) return;
    setIsGenerating(true); setAiError(""); setApproved(false);
    try {
      const response = await fetch("/api/story-generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "revise-script", idea, durationSeconds: draft.totalSeconds, currentDraft: draft, currentScript: fullScript, revisionInstruction }) });
      const payload = await response.json() as { script?: string; sections?: StorySection[]; totalSeconds?: number; error?: string };
      if (!response.ok || !payload.script || !payload.sections || payload.sections.length !== 5) throw new Error(payload.error || "AI belum berhasil merevisi naskah dan struktur fasenya.");
      setDraft((current) => ({ ...current, sections: payload.sections!, totalSeconds: payload.totalSeconds || current.totalSeconds })); setScriptOverride(null); setRevisionInstruction(""); setIsEditing(false);
    } catch (error) { setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi AI Story Engine."); }
    finally { setIsGenerating(false); }
  }
  function startManualEdit() { setRevisionText(fullScript); setIsEditing(true); setRevisionInstruction(""); }
  function saveManualEdit() {
    if (!revisionText.trim()) return;
    setScriptOverride(revisionText.trim()); setApproved(false); setIsEditing(false);
  }
  return <div className="workspace-page story-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke ide</button></div></div></header>
    <main className="wrap story-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>01 · Idea Discovery</button><span>/</span><strong>02 · AI Story Engine</strong></div>
      <section className="story-intro"><div><span className="eyebrow">PHASE 02 · AI STORY ENGINE</span><h1>Naskah cerita<br /><em>dibangun dari ide.</em></h1><p>AI menyusun satu naskah utuh yang mengalir dari pembukaan hingga penutup. Teknik penulisan bekerja di balik layar.</p></div><div className="story-duration"><strong>{Math.floor(draft.totalSeconds / 60) > 0 ? Math.floor(draft.totalSeconds / 60) + "m" : draft.totalSeconds + "s"}</strong><span>TARGET</span><small>DURASI NASKAH</small></div></section>
      <section className="story-source-card"><div><span className="eyebrow">IDE TERPILIH DARI IDEA DISCOVERY</span><h2>{idea.title}</h2><p>{idea.summary}</p><div className="story-source-meta">{idea.sourceType === "news" ? <><span>Berita · {idea.source}</span><span>{idea.publishedAt ? new Date(idea.publishedAt).toLocaleDateString("id-ID") : "Tanggal tidak tersedia"}</span></> : <><span>{idea.hashtag || idea.category}</span><span>Skor tren {idea.score}/100</span>{idea.trendPeriod && <span>Data {idea.trendPeriod}</span>}</>}</div></div></section>
      <section className="story-duration-control"><div><label htmlFor="story-duration-input">Target durasi video</label><p>Default 120 detik. Durasi dapat diubah sesuai kebutuhan cerita.</p></div><div className="story-duration-options"><select id="story-duration-input" value={duration} onChange={(event) => setDuration(event.target.value)}><option value="30">30 detik</option><option value="45">45 detik</option><option value="60">60 detik</option><option value="90">90 detik</option><option value="120">120 detik (default)</option><option value="150">2 menit 30 detik</option><option value="180">3 menit</option><option value="240">4 menit</option><option value="300">5 menit</option><option value="custom">Durasi khusus</option></select>{duration === "custom" && <input aria-label="Durasi khusus dalam detik" type="number" min="15" max="900" value={customSeconds} onChange={(event) => setCustomSeconds(Math.max(15, Math.min(900, Number(event.target.value) || 15)))} />}<button className="button-primary" onClick={generateStory} disabled={isGenerating}>{isGenerating ? "AI sedang menulis..." : aiGenerated ? "Generate ulang naskah ↻" : "Generate naskah dengan AI ✦"}</button></div></section>
      {!aiGenerated && <section className="story-preview-notice"><div><strong>Naskah belum dibuat</strong><p>Pilih Generate naskah dengan AI. Sistem akan menulis naskah lengkap dan menyimpan kelima bagian cerita secara terstruktur untuk tahap berikutnya.</p></div></section>}
      {aiGenerated && <section className="story-preview-notice story-ai-success"><div><strong>Naskah berhasil dibuat oleh AI</strong><p>Model: Cloudflare Workers AI. Naskah dapat direvisi secara keseluruhan. Hasil tetap berupa draft sampai kamu menyetujuinya.</p></div></section>}
      {aiError && <section className="story-ai-error" role="alert"><strong>AI Story Engine:</strong> {aiError}</section>}
      
      {aiGenerated && draft.warnings && draft.warnings.length > 0 && <section className="story-ai-warning"><strong>Catatan verifikasi fakta</strong>{draft.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
      <section className="story-manuscript-panel">
        <div className="story-manuscript-heading"><div><span className="eyebrow">NASKAH CERITA</span><h2>{aiGenerated && draft.title ? draft.title : "Satu cerita utuh"}</h2><p>{aiGenerated ? "Naskah ditampilkan utuh; lima bagian cerita tersimpan terpisah untuk proses lanjutan." : "Belum ada naskah. Generate untuk mulai menulis."}</p></div><button className="back-home" onClick={startManualEdit} disabled={!aiGenerated || isGenerating}>Edit naskah ✎</button></div>
        {isEditing ? <div className="story-revision-editor"><label htmlFor="whole-script-edit">Naskah lengkap</label><textarea id="whole-script-edit" rows={18} value={revisionText} onChange={(event) => setRevisionText(event.target.value)} /><div><button className="back-home" onClick={() => setIsEditing(false)}>Batal</button><button className="button-primary" onClick={saveManualEdit} disabled={!revisionText.trim()}>Simpan perubahan</button></div></div> : aiGenerated ? <div className="story-manuscript-text">{fullScript.split(/\n\s*\n/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div> : <div className="empty-state">Naskah AI akan muncul di sini setelah proses generate berhasil.</div>}
      </section>
      <section className="story-revision-panel"><div><span className="eyebrow">REVISI NASKAH</span><h2>Perkuat keseluruhan cerita</h2><p>Minta AI memperbaiki alur, konflik, emosi, rasa penasaran, atau penutup tanpa menampilkan teknik internal.</p></div><textarea aria-label="Instruksi revisi naskah" rows={3} disabled={!aiGenerated || isGenerating} value={revisionInstruction} onChange={(event) => setRevisionInstruction(event.target.value)} placeholder="Contoh: buat pembukaan lebih mengejutkan, konflik lebih kuat, dan penutup lebih memuaskan." /><button className="button-primary" onClick={reviseWholeScript} disabled={!aiGenerated || isGenerating || revisionInstruction.trim().length < 5}>{isGenerating ? "AI sedang merevisi..." : "Revisi naskah dengan AI ✦"}</button></section>
      <section className="story-engine-footer"><div><span className="eyebrow">REVIEW & APPROVAL</span><h2>{approved ? "Naskah disetujui pada sesi ini" : "Tinjau naskah sebelum lanjut"}</h2><p>Persetujuan ini masih tersimpan di sesi Preview dan belum mengirim naskah ke AI berikutnya.</p></div><div className="story-approval-actions"><button className="back-home" onClick={() => setApproved(false)}>Tandai perlu revisi</button><button className="button-primary" onClick={() => setApproved(true)} disabled={!aiGenerated || isGenerating}>Setujui naskah ✓</button></div></section>
      <p className="story-scope-note">Ruang lingkup Story Engine: penulisan naskah saja. VO, visual produksi, storyboard, sound, editing, dan rendering ditangani tahap AI berikutnya.</p>
    </main>
  </div>;
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [savedIdea, setSavedIdea] = useState<Idea | null>(null);
  function startDiscovery() { setPage("ideas"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function continueToStory() { if (savedIdea) { setPage("story"); window.scrollTo({ top: 0, behavior: "smooth" }); } }
  function goHome() { setPage("home"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  if (page === "home") return <HomePage onStart={startDiscovery} />;
  if (page === "story" && savedIdea) return <StoryEngine idea={savedIdea} onBack={() => { setPage("ideas"); window.scrollTo({ top: 0, behavior: "smooth" }); }} onHome={goHome} />;
  return <IdeaDiscovery onHome={goHome} onSaveIdea={setSavedIdea} onContinue={continueToStory} savedIdea={savedIdea} />;
}

