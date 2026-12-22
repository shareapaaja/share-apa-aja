import { useMemo, useState } from "react";

type Page = "home" | "ideas" | "story";
type Category = { slug: string; name: string; icon: string; description: string; coverage: string };
type Idea = { id: string; title: string; hook: string; summary: string; format: string; score: number; reason: string; category: string; source?: string; sourceUrl?: string; evidenceUrl?: string; hashtag?: string; posts?: number; views?: number; rank?: number; trendPeriod?: string; checkedAt?: string; strongTrend?: boolean; contextSource?: string; contextUrl?: string; subcategories?: string[] };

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
    setHasSearched(false);
  }

  async function discover() {
    if (!selectedCategory || isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)) return;
    setIsSearching(true);
    setHasSearched(false);
    setSourceError("");
    try {
      const response = await fetch(`/api/idea-trends?category=${encodeURIComponent(selectedCategory.slug)}`, { cache: "no-store" });
      const payload = await response.json() as {
        fetchedAt: string; sourceSnapshot: string; trendDataAsOf: string;
        ideas: Array<{ id: string; title: string; hook: string; summary: string; format: string; score: number;
          category: string; hashtag: string; posts: number; views: number; rank: number; source: string;
          sourceUrl: string; evidenceUrl: string; trendPeriod: string; checkedAt: string; strongTrend: boolean; contextSource?: string; contextUrl?: string; subcategories?: string[] }>;
        error?: string;
      };
      if (!response.ok) throw new Error(payload.error || "Sumber tren TikTok sedang tidak tersedia. Coba lagi.");
      const focus = topicQuery.trim().toLocaleLowerCase("id-ID");
      const matchingIdeas = payload.ideas
        .filter((item) => item.score >= 60)
        .filter((item) => selectedCategory.slug !== "edukasi" || item.subcategories?.includes(selectedSubcategory))
        .filter((item) => !focus || (item.title + " " + item.hook + " " + item.summary + " " + item.hashtag).toLocaleLowerCase("id-ID").includes(focus))
        .slice(0, 5)
        .map((item) => ({ ...item, reason: `Peringkat #${item.rank} · ${item.posts.toLocaleString("id-ID")} unggahan · ${item.views.toLocaleString("id-ID")} tayangan · periode ${item.trendPeriod}` }));
      setIdeas(matchingIdeas);
      setLastUpdated(`${payload.fetchedAt} · snapshot sumber ${payload.sourceSnapshot} · data tren ${payload.trendDataAsOf}`);
      if (matchingIdeas.length === 0) setSourceError(focus
        ? "Belum ada tren TikTok yang cocok dengan topik khusus ini dan lolos skor minimal 60/100. Hapus atau ubah topik untuk melihat tren kategori."
        : "Belum ada hashtag yang cocok dengan kategori ini dan lolos skor minimal 60/100 pada snapshot sumber terbaru. Sistem tidak akan mengisi hasil dengan ide rekaan.");
      setHasSearched(true);
    } catch (error) {
      setIdeas([]);
      setSourceError(error instanceof Error ? error.message : "Gagal mengambil data tren TikTok.");
      setHasSearched(true);
    } finally { setIsSearching(false); }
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
        <div className="discovery-action"><span>{selectedSubcategory && selectedCategory.slug === "edukasi" ? `Fokus: ${selectedSubcategory}` : `Kategori: ${selectedCategory.name}`} · Maksimal 5 ide tren · skor minimum 60/100</span><button className="button-primary" onClick={discover} disabled={isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)}>{isSearching ? "Memeriksa tren TikTok..." : "Cari Ide ↗"}</button></div>
      </section>}

      {isSearching && <div className="search-state"><span className="spinner" /> Mengambil tren TikTok Indonesia dan menghitung skor...</div>}
      {hasSearched && <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">TREND-BASED IDEA DISCOVERY</span><h2>{ideas.length} ide tren ditemukan</h2><p>Hanya tren TikTok Indonesia dengan skor minimal 60/100 yang ditampilkan. Maksimal 5 ide; jumlah mengikuti data valid. {lastUpdated ? `Data diambil: ${lastUpdated}` : ""}</p></div><button className="text-button" onClick={discover}>↻ Refresh</button></div>
        {sourceError && <div className="empty-state">{sourceError}</div>}
        {ideas.map((idea, index) => <article className="idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">IDE 0{index + 1}</span><span className="format-tag">TREND TIKTOK · {idea.hashtag}</span>{idea.strongTrend && <span className="format-tag">🔥 SKOR TREN KUAT</span>}<span className="opportunity-score">{idea.score}/100</span></div><h3>{idea.title}</h3><p className="idea-hook"><strong>Hook</strong>{idea.hook}</p><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>DATA TREN</span>{idea.source} · {idea.reason} · Diperiksa {idea.checkedAt}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Buka laporan ↗</a><a href={idea.evidenceUrl} target="_blank" rel="noreferrer">Bukti data ↗</a>{idea.contextUrl && <a href={idea.contextUrl} target="_blank" rel="noreferrer">{idea.contextSource || "Referensi pendukung"} ↗</a>}<span>{idea.views?.toLocaleString("id-ID")} tayangan</span><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}

      {savedIdea && <section className="saved-idea-panel"><div><span className="eyebrow">IDE DIPILIH · TERSIMPAN DI SESI INI</span><h2>{savedIdea.title}</h2><p>Ide ini siap menjadi input untuk AI Story Engine.</p><div className="saved-idea-actions"><button className="button-primary" onClick={onContinue}>Lanjut ke AI Story Engine <span>→</span></button></div></div><span className="saved-check">✓</span></section>}
      <div className="discovery-footnote"><span>ⓘ</span> Sumber tren diperbarui oleh penyedia data secara berkala dan diambil saat pencarian. Skor 60/100 adalah ambang kualitas internal, bukan probabilitas viral. Jika tidak ada data kategori yang lolos, hasil dibiarkan kosong.</div>
    </main>
  </div>;
}


const storyPhases = [
  { id: "phase-1", title: "The Hook & Inciting Incident", time: "00:00–00:05", start: 0, end: 5, snyder: "Opening Image", snyderRole: "Visual pembuka yang langsung menarik perhatian.", mckee: "Inciting Incident", mckeeRole: "Menetapkan nilai awal cerita, biasanya masalah atau kondisi negatif.", prompts: ["Visual atau kalimat pembuka", "Masalah yang mengganggu keseimbangan awal"] },
  { id: "phase-2", title: "Relatable Setup & Desire", time: "00:05–00:15", start: 5, end: 15, snyder: "Save the Cat", snyderRole: "Membangun simpati dan hubungan dengan penonton.", mckee: "Object of Desire", mckeeRole: "Menetapkan tujuan jelas yang ingin dicapai tokoh atau subjek.", prompts: ["Hal yang membuat penonton merasa dekat", "Tujuan spesifik yang ingin dicapai"] },
  { id: "phase-3", title: "Fun & Games + Complications", time: "00:15–00:35", start: 15, end: 35, snyder: "Fun & Games", snyderRole: "Menyajikan janji utama cerita dengan tempo visual yang hidup.", mckee: "Progressive Complications", mckeeRole: "Upaya awal terasa menjanjikan, lalu hambatan meningkat secara bertahap.", prompts: ["Upaya atau proses pertama", "Komplikasi yang membuat tujuan makin sulit"] },
  { id: "phase-4", title: "All Is Lost + The Gap", time: "00:35–00:50", start: 35, end: 50, snyder: "All Is Lost", snyderRole: "Titik terendah, kegagalan, atau kejutan yang mengubah arah cerita.", mckee: "The Gap", mckeeRole: "Memperlihatkan jurang antara ekspektasi dan kenyataan.", prompts: ["Momen titik terendah atau kejutan", "Perbedaan tajam antara yang diharapkan dan kenyataan"] },
  { id: "phase-5", title: "Final Image & Value Shift", time: "00:50–01:00", start: 50, end: 60, snyder: "Final Image", snyderRole: "Visual akhir yang sengaja dikontraskan dengan visual pembuka.", mckee: "Value Shift", mckeeRole: "Perubahan nilai cerita menuju kondisi baru yang lebih positif atau solusi.", prompts: ["Visual akhir yang kontras dengan pembuka", "Perubahan nilai atau solusi yang diperoleh"] },
];
function StoryEngine({ idea, onBack, onHome }: { idea: Idea; onBack: () => void; onHome: () => void }) {
  const [notes, setNotes] = useState<Record<string, string>>({
    "phase-1-0": idea.hook, "phase-1-1": "", "phase-2-0": "", "phase-2-1": "",
    "phase-3-0": "", "phase-3-1": "", "phase-4-0": "", "phase-4-1": "",
    "phase-5-0": "", "phase-5-1": "",
  });
  const [openingValue, setOpeningValue] = useState("Negatif / masalah");
  const [endingValue, setEndingValue] = useState("Positif / solusi");
  const filledCount = Object.values(notes).filter((value) => value.trim().length > 0).length;
  function updateNote(key: string, value: string) { setNotes((current) => ({ ...current, [key]: value })); }
  return <div className="workspace-page story-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke ide</button></div></div></header>
    <main className="wrap story-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>01 · Idea Discovery</button><span>/</span><strong>02 · AI Story Engine</strong></div>
      <section className="story-intro"><div><span className="eyebrow">PHASE 02 · AI STORY ENGINE</span><h1>Bangun cerita<br /><em>dengan struktur yang kuat.</em></h1><p>Blueprint cerita 60 detik menggunakan kombinasi struktur Blake Snyder dan konflik bermakna Robert McKee.</p></div><div className="story-duration"><strong>60</strong><span>DETIK</span><small>5 FASE CERITA</small></div></section>
      <section className="story-source-card"><div><span className="eyebrow">IDE TERPILIH DARI IDEA DISCOVERY</span><h2>{idea.title}</h2><p>{idea.summary}</p><div className="story-source-meta"><span>{idea.hashtag || idea.category}</span><span>Skor tren {idea.score}/100</span>{idea.trendPeriod && <span>Data {idea.trendPeriod}</span>}</div></div><div className="story-source-hook"><small>HOOK DARI IDE TERPILIH</small><strong>{idea.hook}</strong></div></section>
      <section className="story-framework-note"><div><span className="eyebrow">DUAL STORY FRAMEWORK</span><h2>Struktur Snyder. Kedalaman McKee.</h2><p>Snyder mengatur bentuk dan ritme. McKee memastikan tujuan, konflik, jurang ekspektasi, dan perubahan nilai terasa jelas.</p></div><div className="framework-legend"><span><i className="legend-snyder" /> Blake Snyder</span><span><i className="legend-mckee" /> Robert McKee</span></div></section>
      <section className="story-value-arc"><div><label htmlFor="opening-value">Nilai awal cerita</label><select id="opening-value" value={openingValue} onChange={(event) => setOpeningValue(event.target.value)}><option>Negatif / masalah</option><option>Netral / belum diketahui</option><option>Positif / kondisi baik</option></select></div><span className="value-arrow">→</span><div><label htmlFor="ending-value">Nilai akhir cerita</label><select id="ending-value" value={endingValue} onChange={(event) => setEndingValue(event.target.value)}><option>Positif / solusi</option><option>Negatif / konsekuensi</option><option>Ambigu / refleksi</option></select></div><p>Value Shift: <strong>{openingValue}</strong> menjadi <strong>{endingValue}</strong>.</p></section>
      <div className="story-progress"><div><span className="eyebrow">STORY BLUEPRINT WORKSPACE</span><strong>{filledCount}/10 bagian terisi</strong></div><div className="story-progress-track"><i style={{ width: (filledCount * 10) + "%" }} /></div></div>
      <section className="story-phase-list">
        {storyPhases.map((phase, index) => <article className="story-phase-card" key={phase.id}>
          <div className="story-phase-head"><span className="story-phase-number">0{index + 1}</span><div><span className="eyebrow">FASE {index + 1} · {phase.time}</span><h2>{phase.title}</h2></div><span className="story-phase-duration">{phase.end - phase.start} DETIK</span></div>
          <div className="story-method-grid"><div className="story-method snyder-method"><span>BLAKE SNYDER</span><strong>{phase.snyder}</strong><p>{phase.snyderRole}</p></div><div className="story-method mckee-method"><span>ROBERT McKEE</span><strong>{phase.mckee}</strong><p>{phase.mckeeRole}</p></div></div>
          <div className="story-input-grid">{phase.prompts.map((prompt, promptIndex) => { const key = phase.id + "-" + promptIndex; return <label className="story-input-field" key={key}><span>{prompt}</span><textarea value={notes[key] || ""} onChange={(event) => updateNote(key, event.target.value)} placeholder={promptIndex === 0 && index === 0 ? "Hook dari ide terpilih sudah dimasukkan. Silakan kembangkan..." : "Tulis rancangan untuk: " + prompt.toLocaleLowerCase("id-ID") + "..."} rows={3} /></label>; })}</div>
        </article>)}
      </section>
      <section className="story-engine-footer"><div><span className="eyebrow">STATUS WORKSPACE</span><h2>Blueprint awal siap dikembangkan</h2><p>Ini adalah kerangka kerja Preview. Catatan belum dikirim ke model AI, belum disimpan ke server, dan belum menjadi naskah final.</p></div><button className="back-home" onClick={onBack}>← Kembali dan pilih ide lain</button></section>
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
