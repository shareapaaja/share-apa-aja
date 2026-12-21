import { useMemo, useState } from "react";

type Page = "home" | "ideas";
type Category = { slug: string; name: string; icon: string; description: string; coverage: string };
type Idea = { id: string; title: string; hook: string; summary: string; format: string; score: number; reason: string; category: string; source?: string; sourceUrl?: string; publishedAt?: string; sourceType?: "trend" | "news"; viralVerified?: boolean };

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

const ideaSeeds: Record<string, string[]> = {
  edukasi: ["Kenapa langit berubah warna saat matahari terbenam?", "Hal sederhana yang ternyata punya penjelasan ilmiah", "Mitos populer yang sering dianggap sebagai fakta", "Penemuan kecil yang mengubah kebiasaan manusia", "Satu pertanyaan sehari-hari dengan jawaban mengejutkan"],
  teknologi: ["Fitur AI yang diam-diam mengubah cara kita bekerja", "Bagaimana sebuah aplikasi memahami kebiasaan penggunanya?", "Teknologi sederhana di balik fitur yang sering kita pakai", "Apa yang berubah ketika perangkat makin pintar?", "Mitos teknologi yang perlu diluruskan"],
  sains: ["Fenomena alam yang terlihat mustahil tetapi nyata", "Eksperimen sederhana untuk menjelaskan konsep besar", "Mengapa tubuh manusia punya respons otomatis?", "Penemuan sains yang berawal dari pertanyaan kecil", "Apa yang terjadi jika satu hukum alam berubah?"],
  sejarah: ["Keputusan kecil yang mengubah jalannya sejarah", "Benda sehari-hari dengan asal-usul tak terduga", "Kota yang pernah menjadi pusat dunia", "Kesalahpahaman sejarah yang masih dipercaya", "Kisah tokoh di balik peristiwa besar"],
  gaming: ["Mekanik game yang membuat pemain terus kembali", "Easter egg yang luput dari perhatian pemain", "Bagaimana game membangun dunia yang terasa hidup?", "Strategi pemula yang sering justru merugikan", "Evolusi satu genre game dari masa ke masa"],
  olahraga: ["Momen pertandingan yang mengubah momentum", "Mengapa strategi sederhana bisa menentukan hasil?", "Rekor olahraga dengan cerita di balik angkanya", "Peran kecil yang sering luput dari sorotan", "Bagaimana atlet menjaga konsistensi performa?"],
};

function buildIdeas(category: Category, topic: string, subcategory: string): Idea[] {
  const seeds = ideaSeeds[category.slug] ?? [
    `Cerita menarik di balik ${category.name.toLowerCase()} yang jarang dibahas`,
    `Fakta ${category.name.toLowerCase()} yang mengubah cara kita melihat sesuatu`,
    `Kesalahpahaman populer tentang ${category.name.toLowerCase()}`,
    `Perjalanan sebuah hal sederhana dalam dunia ${category.name.toLowerCase()}`,
    `Pertanyaan besar tentang ${category.name.toLowerCase()} dengan jawaban tak terduga`,
  ];
  const focus = topic.trim() || subcategory || category.name;
  return seeds.map((seed, index) => ({
    id: `${category.slug}-${index + 1}`,
    title: topic.trim() ? `${seed.replace(/^(Kenapa|Bagaimana|Apa|Mengapa)/, "Mengulik")} — ${focus}` : seed,
    hook: [
      `Pernah kepikiran kenapa ${focus.toLowerCase()} bisa seperti ini?`,
      `Banyak orang melewatkan satu detail penting tentang ${focus.toLowerCase()}.`,
      `Kelihatannya biasa, tetapi faktanya jauh lebih menarik.`,
      `Ada cerita di balik hal ini yang jarang dibahas.`,
      `Sebelum percaya, coba lihat fakta yang satu ini.`,
    ][index],
    summary: `Konsep konten ${category.name.toLowerCase()} dengan sudut pandang ${focus.toLowerCase()}. Kembangkan melalui penjelasan singkat, contoh konkret, dan penutup yang memberi wawasan baru.`,
    format: ["Explainer", "Storytelling", "Myth vs Fact", "Listicle", "Mini documentary"][index],
    score: [92, 89, 86, 83, 80][index],
    reason: ["Punya pertanyaan pembuka yang mudah dipahami.", "Memiliki ruang untuk membangun rasa ingin tahu.", "Cocok disampaikan lewat contoh visual.", "Alurnya dapat dibuat ringkas dan bertahap.", "Menyediakan peluang untuk payoff yang jelas."][index],
    category: category.name,
  }));
}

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

function IdeaDiscovery({ onHome, onSaveIdea, savedIdea }: { onHome: () => void; onSaveIdea: (idea: Idea) => void; savedIdea: Idea | null }) {
  const [categoryQuery, setCategoryQuery] = useState("");
  const [topicQuery, setTopicQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [selectedSubcategory, setSelectedSubcategory] = useState("");
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);\n  const [lastUpdated, setLastUpdated] = useState("");\n  const [sourceError, setSourceError] = useState("");

  const visibleCategories = useMemo(() => {
    const query = categoryQuery.trim().toLocaleLowerCase("id-ID");
    return query ? categories.filter((item) => (item.name + " " + item.description).toLocaleLowerCase("id-ID").includes(query)) : categories;
  }, [categoryQuery]);

  function chooseCategory(category: Category) {
    setSelectedCategory(category);
    setSelectedSubcategory(category.slug === "edukasi" ? "Sains populer" : "");
    setIdeas([]);
    setHasSearched(false);
  }

  async function discover() {
    if (!selectedCategory || isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)) return;
    setIsSearching(true);
    setHasSearched(false);
    setSourceError("");
    try {
      const response = await fetch(`/api/idea-news?category=${encodeURIComponent(selectedCategory.slug)}`);
      if (!response.ok) throw new Error("Sumber berita sedang tidak dapat dijangkau. Coba Refresh lagi.");
      const payload = await response.json() as { fetchedAt: string; news: Array<{ title: string; summary: string; url: string; publishedAt: string; source: string; sourceUrl: string }> };
      const focus = topicQuery.trim() || selectedSubcategory || selectedCategory.name;
      const trendCandidates = buildIdeas(selectedCategory, topicQuery, selectedSubcategory).slice(0, 3).map((idea) => ({
        ...idea,
        source: "Kandidat editorial · verifikasi TikTok Creative Center",
        sourceUrl: "https://ads.tiktok.com/business/creativecenter/",
        sourceType: "trend" as const,
        viralVerified: false,
        reason: "Sudut ide untuk diperiksa terhadap tren aktual di TikTok Creative Center. Belum diklaim viral.",
      }));
      const newsIdeas: Idea[] = payload.news.slice(0, 2).map((item, index) => ({
        id: `news-${selectedCategory.slug}-${index}-${Date.now()}`,
        title: item.title,
        hook: `Apa dampak atau cerita menarik di balik kabar ini untuk audiens ${focus.toLowerCase()}?`,
        summary: item.summary || "Berita terbaru yang dapat dikembangkan menjadi konten penjelasan atau storytelling.",
        format: "Berita aktual",
        score: 0,
        reason: "Diambil dari feed RSS ANTARA. Periksa artikel sumber sebelum membuat konten.",
        category: selectedCategory.name,
        source: item.source,
        sourceUrl: item.url,
        publishedAt: item.publishedAt,
        sourceType: "news",
        viralVerified: false,
      }));
      if (newsIdeas.length < 2) throw new Error("Feed berita belum menyediakan dua artikel yang valid. Coba Refresh beberapa saat lagi.");
      setIdeas([...trendCandidates, ...newsIdeas]);
      setLastUpdated(payload.fetchedAt);
      setHasSearched(true);
    } catch (error) {
      setIdeas([]);
      setSourceError(error instanceof Error ? error.message : "Gagal mengambil sumber ide.");
      setHasSearched(true);
    } finally {
      setIsSearching(false);
    }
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
        <div className="discovery-action"><span>{selectedSubcategory && selectedCategory.slug === "edukasi" ? `Fokus: ${selectedSubcategory}` : `Kategori: ${selectedCategory.name}`} · Maksimal 5 konsep ide</span><button className="button-primary" onClick={discover} disabled={isSearching || (selectedCategory.slug === "edukasi" && !selectedSubcategory)}>{isSearching ? "Menyusun contoh ide..." : "Temukan Ide ↗"}</button></div>
      </section>}

      {isSearching && <div className="search-state"><span className="spinner" /> Menyiapkan contoh hasil pencarian ide...</div>}
      {hasSearched && <section className="results-panel"><div className="results-heading"><div><span className="eyebrow">DAILY IDEA DISCOVERY · SUMBER TERPISAH</span><h2>{ideas.length === 5 ? "5 ide untuk kategori ini" : "Ide belum tersedia"}</h2><p>Target komposisi: 3 kandidat tren TikTok Creative Center (60%) + 2 berita ANTARA (40%). {lastUpdated ? `Feed diperiksa: ${new Date(lastUpdated).toLocaleString("id-ID")}` : ""}</p></div><button className="text-button" onClick={discover}>↻ Refresh</button></div>
        {sourceError && <div className="empty-state">{sourceError}</div>}
        {ideas.map((idea, index) => <article className="idea-card" key={idea.id}><div className="idea-card-top"><span className="idea-rank">IDE 0{index + 1}</span><span className="format-tag">{idea.sourceType === "trend" ? "Kandidat tren · 60%" : "Berita terbaru · 40%"}</span>{idea.viralVerified && <span className="format-tag">🔥 VIRAL</span>}<span className="opportunity-score">{idea.score ? `${idea.score}/100` : "NEWS"}</span></div><h3>{idea.title}</h3><p className="idea-hook"><strong>Hook</strong>{idea.hook}</p><p className="idea-summary">{idea.summary}</p><div className="idea-reason"><span>SUMBER & STATUS</span>{idea.source} · {idea.reason}{idea.publishedAt ? ` · ${idea.publishedAt}` : ""}</div><div className="idea-card-bottom"><a href={idea.sourceUrl} target="_blank" rel="noreferrer">Buka sumber ↗</a><span>{idea.category}</span><button onClick={() => onSaveIdea(idea)}>Pilih ide ini <b>→</b></button></div></article>)}
      </section>}

      {savedIdea && <section className="saved-idea-panel"><div><span className="eyebrow">IDE DIPILIH · TERSIMPAN DI SESI INI</span><h2>{savedIdea.title}</h2><p>Ide ini siap menjadi input untuk Story Development pada tahap berikutnya.</p></div><span className="saved-check">✓</span></section>}
      <div className="discovery-footnote"><span>ⓘ</span> Berita ditarik dari RSS ANTARA saat pencarian. Tiga kandidat tren masih harus dikurasi dan diverifikasi manual terhadap TikTok Creative Center; emoji 🔥 hanya muncul setelah status viral benar-benar diverifikasi. Data sumber tidak tersedia bukan berarti tren sedang sepi.</div>
    </main>
  </div>;
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [savedIdea, setSavedIdea] = useState<Idea | null>(null);
  function startDiscovery() { setPage("ideas"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function goHome() { setPage("home"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  return page === "home" ? <HomePage onStart={startDiscovery} /> : <IdeaDiscovery onHome={goHome} onSaveIdea={setSavedIdea} savedIdea={savedIdea} />;
}
