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
  { id: "phase-1", title: "The Hook & Inciting Incident", snyder: "Opening Image", snyderRole: "Visual atau gambaran pembuka yang menarik perhatian.", mckee: "Inciting Incident", mckeeRole: "Menetapkan nilai awal dan pemicu masalah cerita.", weight: 10, purpose: "Buka dengan daya tarik kuat dan gangguan yang memulai cerita." },
  { id: "phase-2", title: "Relatable Setup & Desire", snyder: "Save the Cat", snyderRole: "Membangun simpati dan kedekatan penonton.", mckee: "Object of Desire", mckeeRole: "Menetapkan tujuan jelas yang ingin dicapai.", weight: 20, purpose: "Bangun konteks yang relatable dan jelaskan tujuan tokoh." },
  { id: "phase-3", title: "Fun & Games + Complications", snyder: "Fun & Games", snyderRole: "Menghadirkan janji cerita dengan tempo dinamis.", mckee: "Progressive Complications", mckeeRole: "Mengembangkan upaya dan komplikasi secara bertahap.", weight: 40, purpose: "Tunjukkan upaya, perkembangan, dan hambatan yang meningkat." },
  { id: "phase-4", title: "All Is Lost + The Gap", snyder: "All Is Lost", snyderRole: "Menghadirkan titik terendah atau kejutan yang bermakna.", mckee: "The Gap", mckeeRole: "Memperlihatkan celah antara ekspektasi dan kenyataan.", weight: 15, purpose: "Hadapkan harapan dengan kenyataan dan munculkan titik terendah." },
  { id: "phase-5", title: "Final Image & Value Shift", snyder: "Final Image", snyderRole: "Menghadirkan kontras yang terasa dengan pembukaan.", mckee: "Value Shift", mckeeRole: "Menunjukkan perubahan nilai menuju solusi atau akhir yang dipilih.", weight: 15, purpose: "Tutup dengan perubahan nilai dan payoff yang menjawab pembukaan." },
];

type StorySection = { id: string; title: string; duration: number; script: string; narrative: string; transition: string; subBeats: Array<{ id: string; label: string; duration: number }> };
type StoryDraft = { sections: StorySection[]; totalSeconds: number; title?: string; premise?: string; audiencePromise?: string; warnings?: string[] };

function formatTime(seconds: number) {
  const mm = Math.floor(seconds / 60).toString().padStart(2, "0");
  const ss = Math.floor(seconds % 60).toString().padStart(2, "0");
  return mm + ":" + ss;
}

function buildPreviewDraft(idea: Idea, totalSeconds: number): StoryDraft {
  const safeDuration = Math.max(15, Math.min(900, Math.round(totalSeconds || 120)));
  const weights = storyPhases.map((phase) => phase.weight);
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  let elapsed = 0;
  const sections = storyPhases.map((phase, index) => {
    const duration = index === storyPhases.length - 1
      ? safeDuration - elapsed
      : Math.max(1, Math.round(safeDuration * phase.weight / totalWeight));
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
    const subBeats = Array.from({ length: subBeatCount }, (_, subIndex) => ({ id: phase.id + "-sub-" + (subIndex + 1), label: subBeatCount === 1 ? "Alur utama" : ["Pengenalan", "Pengembangan", "Pendalaman", "Komplikasi", "Puncak", "Penghubung"][subIndex], duration: subIndex === subBeatCount - 1 ? duration - baseSubBeatDuration * (subBeatCount - 1) : baseSubBeatDuration }));
    return { id: phase.id, title: phase.title, duration, script: scripts[index], narrative: narratives[index], transition: transitions[index], subBeats };
  });
  return { sections, totalSeconds: safeDuration };
}

function StoryEngine({ idea, onBack, onHome }: { idea: Idea; onBack: () => void; onHome: () => void }) {
  const [duration, setDuration] = useState("120");
  const [customSeconds, setCustomSeconds] = useState(120);
  const [draft, setDraft] = useState<StoryDraft>(() => buildPreviewDraft(idea, 120));
  const [editingPhase, setEditingPhase] = useState<string | null>(null);
  const [revisionText, setRevisionText] = useState("");
  const [aiRevisionInstruction, setAiRevisionInstruction] = useState("");
  const [approved, setApproved] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiGenerated, setAiGenerated] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiRemainingCalls, setAiRemainingCalls] = useState<number | null>(null);

  async function generateStory() {
    const seconds = duration === "custom" ? customSeconds : Number(duration);
    if (!Number.isFinite(seconds) || seconds < 15 || seconds > 900 || isGenerating) return;
    setIsGenerating(true);
    setAiError("");
    setApproved(false);
    try {
      const response = await fetch("/api/story-generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "generate", idea, durationSeconds: seconds }),
      });
      const payload = await response.json() as { draft?: StoryDraft; error?: string; remainingPreviewRequests?: number };
      if (!response.ok || !payload.draft) throw new Error(payload.error || "AI belum berhasil membuat naskah. Coba lagi.");
      setDraft(payload.draft);
      setAiGenerated(true);
      setAiRemainingCalls(typeof payload.remainingPreviewRequests === "number" ? payload.remainingPreviewRequests : null);
      setEditingPhase(null);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi AI Story Engine.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function requestAIRevision(phaseId: string) {
    if (!aiRevisionInstruction.trim() || isGenerating) return;
    setIsGenerating(true);
    setAiError("");
    try {
      const response = await fetch("/api/story-generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: "revise-phase",
          idea,
          durationSeconds: draft.totalSeconds,
          currentDraft: draft,
          targetPhaseId: phaseId,
          revisionInstruction: aiRevisionInstruction,
        }),
      });
      const payload = await response.json() as { section?: StorySection; error?: string; remainingPreviewRequests?: number };
      if (!response.ok || !payload.section) throw new Error(payload.error || "AI belum berhasil merevisi fase ini.");
      setDraft((current) => ({
        ...current,
        sections: current.sections.map((section) => section.id === phaseId ? payload.section as StorySection : section),
      }));
      setAiGenerated(true);
      setAiRemainingCalls(typeof payload.remainingPreviewRequests === "number" ? payload.remainingPreviewRequests : null);
      setAiRevisionInstruction("");
      setEditingPhase(null);
      setApproved(false);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Tidak dapat menghubungi AI Story Engine.");
    } finally {
      setIsGenerating(false);
    }
  }

  function startRevision(section: StorySection) {
    setEditingPhase(section.id);
    setRevisionText(section.script);
    setAiRevisionInstruction("");
  }
  function saveRevision() {
    if (!editingPhase || !revisionText.trim()) return;
    setDraft((current) => ({
      ...current,
      sections: current.sections.map((section) => section.id === editingPhase ? { ...section, script: revisionText.trim() } : section),
    }));
    setApproved(false);
    setEditingPhase(null);
    setRevisionText("");
  }
  const completedPhases = draft.sections.filter((section) => section.script.trim().length > 0).length;
  let cursor = 0;

  return <div className="workspace-page story-engine-page">
    <header className="workspace-topbar"><div className="wrap workspace-topbar-inner"><Brand onClick={onHome} /><div className="workspace-top-actions"><span className="preview-pill"><i /> PREVIEW MODE</span><button className="back-home" onClick={onBack}>← Kembali ke ide</button></div></div></header>
    <main className="wrap story-main">
      <div className="breadcrumb"><button onClick={onHome}>Beranda</button><span>/</span><button onClick={onBack}>01 · Idea Discovery</button><span>/</span><strong>02 · AI Story Engine</strong></div>
      <section className="story-intro"><div><span className="eyebrow">PHASE 02 · AI STORY ENGINE</span><h1>Naskah cerita<br /><em>dibangun dari ide.</em></h1><p>AI menulis naskah lengkap dengan lima fase Snyder + McKee. Durasi dan subfase dibagi adaptif, tanpa mengubah urutan framework.</p></div><div className="story-duration"><strong>{Math.floor(draft.totalSeconds / 60) > 0 ? Math.floor(draft.totalSeconds / 60) + "m" : draft.totalSeconds + "s"}</strong><span>TARGET</span><small>5 FASE WAJIB</small></div></section>
      <section className="story-source-card"><div><span className="eyebrow">IDE TERPILIH DARI IDEA DISCOVERY</span><h2>{idea.title}</h2><p>{idea.summary}</p><div className="story-source-meta"><span>{idea.hashtag || idea.category}</span><span>Skor tren {idea.score}/100</span>{idea.trendPeriod && <span>Data {idea.trendPeriod}</span>}</div></div><div className="story-source-hook"><small>HOOK DARI IDE TERPILIH</small><strong>{idea.hook}</strong></div></section>
      <section className="story-framework-note"><div><span className="eyebrow">KERANGKA NARATIF WAJIB</span><h2>Lima fase. Urutan tidak boleh berubah.</h2><p>Setiap fase menjalankan pasangan teknik Blake Snyder dan Robert McKee. AI boleh menambah subfase dan mengatur durasi secara adaptif, tetapi tidak boleh menghapus, menukar, atau mengganti fungsi fase.</p></div><div className="framework-legend"><span><i className="legend-snyder" /> Blake Snyder</span><span><i className="legend-mckee" /> Robert McKee</span></div></section>
      <section className="story-duration-control"><div><label htmlFor="story-duration-input">Target durasi video</label><p>Default 120 detik. AI akan membagi durasi sesuai kebutuhan cerita, maksimal 15 menit pada Preview.</p></div><div className="story-duration-options"><select id="story-duration-input" value={duration} onChange={(event) => setDuration(event.target.value)}><option value="30">30 detik</option><option value="60">60 detik</option><option value="90">90 detik</option><option value="120">120 detik (default)</option><option value="180">3 menit</option><option value="300">5 menit</option><option value="custom">Durasi khusus</option></select>{duration === "custom" && <input aria-label="Durasi khusus dalam detik" type="number" min="15" max="900" value={customSeconds} onChange={(event) => setCustomSeconds(Math.max(15, Math.min(900, Number(event.target.value) || 15)))} />}<button className="button-primary" onClick={generateStory} disabled={isGenerating}>{isGenerating ? "AI sedang menulis..." : aiGenerated ? "Generate ulang dengan AI ↻" : "Generate naskah dengan AI ✦"}</button></div></section>
      {!aiGenerated && <section className="story-preview-notice"><div><strong>Contoh lokal — belum menjadi naskah AI</strong><p>Tekan tombol Generate naskah dengan AI untuk membuat naskah sungguhan. Contoh awal ini hanya membantu memeriksa tampilan lima fase.</p></div></section>}
      {aiGenerated && <section className="story-preview-notice story-ai-success"><div><strong>Naskah berhasil dibuat oleh AI</strong><p>Model: Cloudflare Workers AI · {aiRemainingCalls === null ? "Kuota Preview aktif" : "Sisa permintaan Preview hari ini: " + aiRemainingCalls + " dari 8"}. Hasil tetap berupa draft sampai kamu menyetujuinya.</p></div></section>}
      {aiError && <section className="story-ai-error" role="alert"><strong>AI Story Engine:</strong> {aiError}</section>}
      {draft.title && <section className="story-draft-heading"><span className="eyebrow">JUDUL NASKAH</span><h2>{draft.title}</h2>{draft.premise && <p>{draft.premise}</p>}{draft.audiencePromise && <small>Janji untuk penonton: {draft.audiencePromise}</small>}</section>}
      {draft.warnings && draft.warnings.length > 0 && <section className="story-ai-warning"><strong>Catatan verifikasi fakta</strong>{draft.warnings.map((warning, index) => <p key={index}>{warning}</p>)}</section>}
      <div className="story-progress"><div><span className="eyebrow">DRAFT NASKAH</span><strong>{completedPhases}/5 fase {aiGenerated ? "dihasilkan AI" : "memiliki contoh lokal"}</strong></div><div className="story-progress-track"><i style={{ width: (completedPhases * 20) + "%" }} /></div></div>
      <section className="story-phase-list">
        {draft.sections.map((section, index) => {
          const phase = storyPhases[index];
          const start = cursor;
          cursor += section.duration;
          return <article className="story-phase-card" key={phase.id}>
            <div className="story-phase-head"><span className="story-phase-number">0{index + 1}</span><div><span className="eyebrow">FASE {index + 1} · {formatTime(start)}–{formatTime(cursor)}</span><h2>{phase.title}</h2></div><span className="story-phase-duration">{section.duration} DETIK</span></div>
            <div className="story-method-grid"><div className="story-method snyder-method"><span>BLAKE SNYDER</span><strong>{phase.snyder}</strong><p>{phase.snyderRole}</p></div><div className="story-method mckee-method"><span>ROBERT McKEE</span><strong>{phase.mckee}</strong><p>{phase.mckeeRole}</p></div></div>
            <div className="story-generated-content"><div><span className="eyebrow">FUNGSI DALAM CERITA</span><p>{phase.purpose}</p><p>{section.narrative}</p><div className="story-subbeat-list"><strong>Pembagian internal adaptif</strong>{section.subBeats.map((subBeat, subIndex) => <span key={subBeat.id}>Subfase {subIndex + 1}: {subBeat.label} · {subBeat.duration} detik</span>)}</div></div><div className="story-script-block"><span className="eyebrow">NASKAH / NARASI</span><p>{section.script}</p></div><div className="story-transition"><strong>Transisi ke fase berikutnya</strong><p>{section.transition}</p></div></div>
            <div className="story-phase-actions"><span>Estimasi {section.duration} detik</span><button className="back-home" onClick={() => startRevision(section)}>Revisi fase ini ✎</button></div>
            {editingPhase === section.id && <div className="story-revision-editor"><label htmlFor={"revision-" + section.id}>Edit naskah fase {index + 1} secara manual</label><textarea id={"revision-" + section.id} rows={5} value={revisionText} onChange={(event) => setRevisionText(event.target.value)} /><div><button className="back-home" onClick={() => setEditingPhase(null)}>Batal</button><button className="button-primary" onClick={saveRevision}>Simpan edit manual</button></div><label htmlFor={"ai-revision-" + section.id}>Atau minta AI merevisi fase ini</label><textarea id={"ai-revision-" + section.id} rows={3} value={aiRevisionInstruction} onChange={(event) => setAiRevisionInstruction(event.target.value)} placeholder="Contoh: buat konflik lebih kuat, dialog lebih natural, dan akhir fase lebih menggantung." /><div><button className="button-primary" onClick={() => requestAIRevision(section.id)} disabled={isGenerating || aiRevisionInstruction.trim().length < 5}>{isGenerating ? "AI sedang merevisi..." : "Revisi dengan AI ✦"}</button></div></div>}
          </article>;
        })}
      </section>
      <section className="story-engine-footer"><div><span className="eyebrow">REVIEW & APPROVAL</span><h2>{approved ? "Naskah disetujui pada sesi ini" : "Tinjau naskah sebelum lanjut"}</h2><p>Persetujuan ini masih tersimpan di sesi Preview dan belum mengirim naskah ke AI berikutnya. Revisi satu fase tidak mengubah fase lain.</p></div><div className="story-approval-actions"><button className="back-home" onClick={() => setApproved(false)}>Tandai perlu revisi</button><button className="button-primary" onClick={() => setApproved(true)}>Setujui naskah ✓</button></div></section>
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

