type TrendPoint = [string, number];
type TrendRecord = { rank: number; name: string; posts: number; views: number; curve?: TrendPoint[]; description?: string; sampleCaptions?: string[]; captions?: string[]; categoryLabel?: string; desc?: string; context?: string; sample_captions?: string[] };
type TrendFeed = { retrievedOn: string; market: string; hashtagsAsOf: string; hashtags30AsOf: string; hashtags7: TrendRecord[]; hashtags30: TrendRecord[] };

type Angle = { category: string; title: string; hook: string; summary: string; format: string; subcategories?: string[]; contextSource?: string; contextUrl?: string };

const ANGLES: Record<string, Angle> = {
  raport: { category: "psikologi", title: "Momen pembagian rapor: apa yang lebih penting dari angka?", hook: "Nilai rapor bagus itu penting, tapi apa yang sebenarnya perlu dirayakan?", summary: "Angkat tren pembagian rapor menjadi konten edukatif tentang proses belajar, perkembangan anak, dan cara orang tua memberi dukungan tanpa membandingkan.", format: "Edukasi · storytelling", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  science: { category: "sains", title: "Fakta sains di balik topik #science yang sedang ramai", hook: "Apa fakta ilmiah paling mengejutkan di balik tren ini?", summary: "Bangun explainer berbasis jurnal atau lembaga ilmiah tepercaya. Bedakan fakta teruji, hipotesis, dan spekulasi.", format: "Sains populer · fact check" },
  space: { category: "antariksa", title: "Fenomena antariksa yang sedang ramai dibahas", hook: "Apa yang sebenarnya terjadi di luar angkasa?", summary: "Jelaskan fenomena astronomi dengan data lembaga antariksa dan hindari klaim sensasional tanpa bukti.", format: "Astronomi · explainer" },
  astronomy: { category: "antariksa", title: "Membaca tren astronomi dengan penjelasan ilmiah", hook: "Apa yang bisa kita pelajari dari fenomena langit ini?", summary: "Gunakan sumber observatorium atau lembaga antariksa untuk memisahkan pengamatan dari interpretasi.", format: "Astronomi · explainer" },
  animals: { category: "hewan", title: "Perilaku hewan yang sedang menarik perhatian", hook: "Apa penjelasan ilmiah di balik perilaku hewan ini?", summary: "Verifikasi spesies dan konteks video, lalu gunakan referensi konservasi atau dokter hewan. Jangan menebak kondisi satwa.", format: "Hewan · edukasi" },
  wildlife: { category: "hewan", title: "Kisah satwa liar yang perlu dipahami", hook: "Apa yang membuat satwa ini menjadi perhatian?", summary: "Jelaskan habitat, perilaku, atau konservasi dengan rujukan lembaga satwa dan ahli yang kredibel.", format: "Satwa liar · edukasi" },
  nature: { category: "alam", title: "Fenomena alam yang sedang menjadi tren", hook: "Apa penjelasan di balik fenomena alam ini?", summary: "Cocokkan tren dengan data lembaga lingkungan atau meteorologi. Hindari klaim penyebab bencana tanpa bukti.", format: "Alam · explainer" },
  environment: { category: "alam", title: "Isu lingkungan di balik tren yang sedang ramai", hook: "Apa dampak isu lingkungan ini dalam kehidupan sehari-hari?", summary: "Gunakan data lembaga lingkungan dan riset yang dapat ditelusuri; sertakan konteks lokal bila tersedia.", format: "Lingkungan · explainer" },
  climate: { category: "alam", title: "Membahas perubahan iklim dengan data, bukan sensasi", hook: "Apa yang ditunjukkan data iklim terbaru?", summary: "Gunakan sumber ilmiah dan lembaga meteorologi resmi serta jelaskan perbedaan cuaca dan iklim.", format: "Iklim · fact check" },
  pembagianraport: { category: "psikologi", title: "Cerita di balik momen pembagian rapor", hook: "Kenapa satu lembar rapor bisa memunculkan begitu banyak emosi?", summary: "Bahas cara membaca hasil belajar secara sehat dan mengubah momen pembagian rapor menjadi refleksi yang membangun.", format: "Edukasi · explainer", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  nilairapot: { category: "psikologi", title: "Nilai rapor bukan satu-satunya ukuran kemampuan", hook: "Apakah nilai di rapor benar-benar menggambarkan semua potensi siswa?", summary: "Jelaskan perbedaan nilai akademik, keterampilan, minat, dan perkembangan karakter dengan contoh sederhana.", format: "Edukasi · explainer", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  rapotsekolah: { category: "psikologi", title: "Hal yang bisa dipelajari dari tren #rapotsekolah", hook: "Apa yang sebaiknya dilakukan setelah menerima rapor?", summary: "Buat panduan singkat untuk mengevaluasi hasil belajar dan menyusun target semester berikutnya.", format: "Edukasi · tips", subcategories: ["Fakta sehari-hari"] },
  creatorsightsinsightview: { category: "teknologi", title: "Cara kreator membaca kebutuhan audiens lewat Creator Search Insights", hook: "Bagaimana cara tahu apa yang sedang dicari pengguna TikTok?", summary: "Jelaskan fitur pencarian kreator dan cara mengubah topik yang dicari audiens menjadi ide konten yang relevan.", format: "Tech explainer · tutorial" },
  "2026recap": { category: "sejarah", title: "Menyusun kilas balik 2026 dari tren yang ramai", hook: "Kalau 2026 dirangkum dalam 60 detik, momen apa yang wajib masuk?", summary: "Gunakan tren kilas balik sebagai format untuk merangkum peristiwa, perubahan, dan momen penting sepanjang tahun dengan sumber yang dapat diperiksa.", format: "Kilas balik · timeline", contextSource: "TikTok Newsroom · The Year on TikTok 2026", contextUrl: "https://newsroom.tiktok.com/the-year-on-tiktok-2026-deretan-momen-global-ikonik-yang-terjadi-di-tahun-ini?lang=id-ID" },
  oralcare: { category: "kesehatan", title: "Kebiasaan oral care yang sering keliru", hook: "Apakah cara menyikat gigi yang biasa kita lakukan sudah benar?", summary: "Buat edukasi dasar tentang kebersihan mulut dengan merujuk panduan tenaga kesehatan; jangan memberi diagnosis atau klaim medis.", format: "Health explainer" },
  perlinsosdigital: { category: "finansial", title: "Memahami perlindungan sosial di era layanan digital", hook: "Bagaimana memastikan informasi bantuan sosial digital benar dan aman?", summary: "Jelaskan cara memeriksa informasi program perlindungan sosial melalui kanal resmi, mengenali tautan palsu, dan menjaga data pribadi. Jangan mengklaim kelayakan bantuan tanpa pemeriksaan resmi.", format: "Literasi finansial · layanan publik" },
  g20: { category: "finansial", title: "Apa arti pembahasan G20 bagi ekonomi sehari-hari?", hook: "Forum ekonomi global seperti G20 sebenarnya berdampak ke kehidupan kita lewat apa?", summary: "Buat explainer dasar tentang kerja sama ekonomi internasional, perdagangan, dan stabilitas keuangan dengan merujuk dokumen resmi G20. Hindari klaim kebijakan yang belum diputuskan.", format: "Ekonomi · explainer" },
  classmeeting: { category: "psikologi", title: "Mengapa class meeting jadi momen penting di sekolah?", hook: "Apakah kegiatan class meeting hanya soal lomba dan hiburan?", summary: "Angkat tren class meeting untuk membahas kerja sama, sportivitas, kreativitas, dan pembelajaran sosial di luar kelas.", format: "Edukasi · storytelling", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  selamathariguru: { category: "psikologi", title: "Hal sederhana yang membuat peran guru bermakna", hook: "Pelajaran apa dari seorang guru yang masih kita ingat sampai sekarang?", summary: "Buat cerita apresiasi guru yang berfokus pada pengalaman belajar dan dampak pendidikan, tanpa mengarang kutipan atau kisah nyata.", format: "Edukasi · human story", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  promoguncang11: { category: "finansial", title: "Cara membaca promo besar tanpa terjebak belanja impulsif", hook: "Diskon besar belum tentu berarti kamu benar-benar hemat. Kenapa?", summary: "Gunakan percakapan promo sebagai pintu masuk edukasi membandingkan harga, menghitung kebutuhan, dan menghindari belanja impulsif.", format: "Literasi finansial · tips" },
  masaindahlainnya: { category: "budaya", title: "Membaca tren cerita #masaindahlainnya", hook: "Mengapa cerita sederhana tentang masa lalu bisa terasa dekat bagi banyak orang?", summary: "Bedah unsur nostalgia, memori, dan storytelling yang membuat format kilas balik mudah dibagikan.", format: "Budaya populer · storytelling" },
  filmmasaindahlainnya: { category: "budaya", title: "Mengapa cerita film dan nostalgia kembali ramai?", hook: "Apa yang membuat penonton ingin mengulang cerita yang pernah mereka kenal?", summary: "Buat ulasan atau analisis cerita dengan fokus pada tema, karakter, dan respons penonton; hindari spoiler tanpa peringatan.", format: "Film · cultural analysis" },
  sundanese: { category: "budaya", title: "Mengangkat bahasa dan budaya Sunda lewat konten pendek", hook: "Ungkapan Sunda apa yang punya makna menarik untuk generasi sekarang?", summary: "Jadikan perhatian pada hashtag budaya sebagai inspirasi konten bahasa, tradisi, dan cerita lokal dengan pengecekan konteks budaya.", format: "Budaya lokal · explainer" },
};

const LEGACY_CATEGORY: Record<string, string> = {
  "alam":"alam","fesyen-kecantikan":"budaya","gaya-hidup":"psikologi","hewan-peliharaan":"hewan",
  "humor":"budaya","kesehatan-kebugaran":"kesehatan","konten-buatan-ai":"teknologi",
  "makanan-minuman":"budaya","olahraga":"budaya","perjalanan":"geografi","seni-kreatif":"budaya","tarian":"budaya",
};

const CATEGORY_SYNONYMS: Record<string, string[]> = {
  "fesyen-kecantikan":["outfit","ootd","skincare routine","makeup tutorial","beauty creator","fashion trend","perawatan diri"],
  "gaya-hidup":["school","sekolah","family","keluarga","productivity","produktif","self improvement","pengembangan diri","kerja","work","relationship","relasi","keseharian","daily life","parenting"],
  "hewan-peliharaan":["pet care","adopsi","adoption","rescued","hewan lucu","animal rescue"],
  "humor":["meme","memes","funny","jokes","parodi","sketsa","reaction","receh"],
  "kesehatan-kebugaran":["workout","gym","exercise","diet","nutrition","mental health","kesehatan mental"],
  "konten-buatan-ai":["chatgpt","gemini","genai","generative","llm","prompt","ai tools","artificial intelligence"],
  "makanan-minuman":["street food","jajanan","resep viral","masak","cooking","food review","kuliner"],
  "olahraga":["football","soccer","futsal","badminton","bulutangkis","basket","running","marathon","sport"],
  "perjalanan":["travel","traveling","wisata","liburan","destination","backpacking","staycation"],
  "seni-kreatif":["drawing","illustration","craft","diy","photography","design","artwork"],
  "tarian":["dance","dancing","choreo","choreography","cover dance","joget"],
  "alam":["nature","wildlife","cuaca","weather","environment","climate"],
  "psikologi":["school","sekolah","keluarga","family","relationship","relasi","habit","kebiasaan","motivation","motivasi"],
  "budaya":["tradisi","tradition","bahasa","language","nostalgia","film","music","musik"],
  "teknologi":["ai","artificial intelligence","chatgpt","gemini","gadget","apps","aplikasi","digital"],
  "finansial":["money","uang","saving","menabung","budget","belanja","promo","crypto","bitcoin"],
  "sains":["science","experiment","eksperimen","discovery","penemuan"],
  "mitos-fakta":["truth","truthcheck","truthbomb","factorfiction","factvsfiction","urbanlegend","urbanlegends","legend","rumor","rumour","viralclaim","viralclaims","klaimviral","cekmitos","faktaviral","faktanya","faktadulu","percayaatauenggak","percayaenggak","katanyamitos","ternyatabukan","bongkarmitos","bongkarfakta","hoaxbuster","hoaxalert","hoaksviral","debunking","falsebelief","falseclaim","falseclaims","misleading","misinformation","disinformation","salahkaprah","anggapan","anggapanumum","kepercayaan","superstition","urbanmyth","urbanmyths","factcheckid","cekfaktaid"],
  "sejarah":["history","heritage","nostalgia","masa lalu","warisan"],
  "antariksa":["space","astronomy","planet","nasa"],
  "hewan":["animal","wildlife","satwa","species"],
  "rekayasa":["engineering","robot","invention","mesin"],
  "geografi":["travel","country","negara","map","peta","destination"]
};

const CATEGORY_TERMS: Record<string, string[]> = {

  "fesyen-kecantikan":["fashion","beauty","style","makeup","skincare","cosmetic","fesyen","kecantikan"],
  "gaya-hidup":["lifestyle","habit","productivity","wellness","psychology","personal growth","gaya hidup","kebiasaan","motivasi"],
  "hewan-peliharaan":["pet","pets","cat","dog","kucing","anjing","hewan","animal","veterinary"],
  "humor":["humor","humour","comic","comics","xkcd","satire","komedi","lucu"],
  "kesehatan-kebugaran":["health","fitness","wellness","nutrition","exercise","kesehatan","kebugaran","nutrisi"],
  "konten-buatan-ai":["ai","artificialintelligence","machinelearning","generativeai","robot","teknologi"],
  "makanan-minuman":["food","cooking","recipe","culinary","makanan","minuman","kuliner","resep"],
  "olahraga":["sport","sports","football","soccer","basketball","tennis","cricket","olahraga","atlet"],
  "perjalanan":["travel","tourism","destination","geography","perjalanan","wisata","destinasi"],
  "seni-kreatif":["art","design","creative","illustration","photography","music","seni","desain","kreatif"],
  "tarian":["dance","dancing","choreography","tari","tarian","penari","koreografi"],

  sains:["science","sains","physics","fisika","biology","biologi","chemistry","kimia","research","ilmiah","experiment","eksperimen","scientific","genetics","evolution"],
  "mitos-fakta":["mitos","fakta","myth","myths","mythbuster","mythbusting","mythvsfact","mitosataufakta","mitosvsfakta","tahukahkamu","tahukah","benarkah","cekfakta","factcheck","factchecking","faktadibalik","miskonsepsi","misconception","hoaks","hoax","debunk","trueorfalse","katanya","ternyata","percaya","mitosfakta"],
  antariksa:["space","antariksa","astronomy","astronomi","nasa","planet","galaxy","galaksi","universe","cosmos","telescope","teleskop","mars","moon","bulan","stars"],
  sejarah:["history","sejarah","heritage","museum","arkeologi","ancient","kerajaan","civilization","peradaban","artifact","artefak","timeline","2026recap"],
  psikologi:["psychology","psikologi","brain","otak","behavior","perilaku","emotion","emosi","memory","memori","mentalhealth","cognitive","kognitif","habit","kebiasaan"],
  kesehatan:["health","healthy","kesehatan","medis","medical","anatomy","anatomi","nutrition","nutrisi","wellness","sleep","tidur","oralcare","fitness"],
  teknologi:["tech","teknologi","digital","artificialintelligence","gadget","android","iphone","robot","coding","startup","software","computer","komputer","cyber","algorithm"],
  hewan:["animal","animals","wildlife","satwa","hewan","kucing","cat","dog","anjing","fauna","bird","burung","mammal","mamalia","species"],
  alam:["nature","environment","climate","alam","lingkungan","bumi","earth","forest","hutan","ocean","laut","wildfire","cuaca","weather","ecosystem","ekosistem"],
  finansial:["finance","financial","finansial","money","uang","ekonomi","economy","bisnis","business","invest","investasi","bank","rupiah","crypto","bitcoin","saham","stock","inflation"],
  budaya:["culture","budaya","tradisi","anthropology","antropologi","art","seni","language","bahasa","heritage","festival","dance","tari","custom","adat"],
  rekayasa:["engineering","rekayasa","engineer","insinyur","machine","mesin","robotics","robotika","construction","konstruksi","infrastructure","infrastruktur","transport","transportasi","invention","penemuan"],
  geografi:["geography","geografi","geographic","peta","map","country","negara","continent","benua","mountain","gunung","river","sungai","island","pulau","landscape","topography"],
};
function inferAngle(name: string, category: string, extraTerms: string[] = []): Angle | null {
  const normalized = name.toLocaleLowerCase("id-ID").replace(/[^a-z0-9]/g, "");
  const terms = [...(CATEGORY_TERMS[category] || []), ...extraTerms];
  if (!terms.some((term) => { const key = term.toLocaleLowerCase("id-ID").replace(/[^a-z0-9]/g, ""); return key.length >= 4 && normalized.includes(key); })) return null;
  const readable = name.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim();
  return {
    category,
    title: `Apa yang membuat #${readable} ramai dibicarakan?`,
    hook: `Sebenarnya, apa konteks di balik tren #${readable}?`,
    summary: `Hashtag #${readable} tercatat dalam data tren TikTok Indonesia. Telusuri video yang menggunakan hashtag ini untuk memastikan konteksnya, lalu susun penjelasan berdasarkan sumber tepercaya. Jangan menebak detail yang belum terverifikasi.`,
    format: `Trend explainer · ${category}`,
  };
}

function scoreTrend(item: TrendRecord, asOf: string, now: Date): number {
  const views = Math.max(0, item.views || 0);
  const posts = Math.max(0, item.posts || 0);
  const curve = item.curve ?? [];
  const latestMomentum = curve.length ? Math.max(0, Math.min(100, curve[curve.length - 1][1])) : 0;
  const popularity = Math.min(40, Math.log10(views + 1) / 9 * 40);
  const activity = Math.min(20, Math.log10(posts + 1) / 6 * 20);
  const momentum = latestMomentum / 100 * 20;
  const rank = Math.max(0, 10 * (1 - (Math.max(1, item.rank) - 1) / 50));
  const ageDays = Math.max(0, (now.getTime() - new Date(asOf + "T23:59:59Z").getTime()) / 86400000);
  const freshness = ageDays <= 7 ? 10 : ageDays <= 14 ? 7 : ageDays <= 30 ? 3 : 0;
  return Math.round(popularity + activity + momentum + rank + freshness);
}

function toIdea(item: TrendRecord, angle: Angle, asOf: string, trendPeriod: string, feed: TrendFeed, now: Date) {
  const score = scoreTrend(item, asOf, now);
  return {
    id: `${feed.market}-${item.name}-${asOf}`,
    hashtag: `#${item.name}`,
    title: angle.title,
    hook: angle.hook,
    summary: angle.summary,
    format: angle.format,
    score,
    category: angle.category,
    posts: item.posts,
    views: item.views,
    rank: item.rank,
    momentum: item.curve?.length ? item.curve[item.curve.length - 1][1] : null,
    source: "TokConnect · data tren TikTok Indonesia",
    sourceUrl: "https://tokconnect.com/trends/indonesia/",
    evidenceUrl: "https://tokconnect.com/data/trends-markets/ID.json",
    trendPeriod,
    dataAsOf: asOf,
    checkedAt: feed.retrievedOn,
    strongTrend: score >= 80,
    trendLevel: score >= 60 ? "Tren Populer" : "Tren Berkembang",
    contextSource: angle.contextSource,
    contextUrl: angle.contextUrl,
    subcategories: angle.subcategories,
    trendDescription: (typeof item.description === "string" ? item.description : typeof item.desc === "string" ? item.desc : typeof item.context === "string" ? item.context : "").slice(0, 700),
    sampleCaptions: (Array.isArray(item.sampleCaptions) ? item.sampleCaptions : Array.isArray(item.sample_captions) ? item.sample_captions : Array.isArray(item.captions) ? item.captions : []).filter((value): value is string => typeof value === "string").slice(0, 5).map(value => value.slice(0, 240)),
    categoryLabel: typeof item.categoryLabel === "string" ? item.categoryLabel.slice(0, 80) : angle.category,
  };
}


async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    await response.body?.cancel();
    throw new Error("Respons sumber melewati batas ukuran yang diizinkan.");
  }
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error("Respons sumber melewati batas ukuran yang diizinkan.");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
}
export async function onRequestGet({ request }: { request: Request }): Promise<Response> {
  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "").toLowerCase();
  const legacyCategory = LEGACY_CATEGORY[category] || category;
  const allowed = new Set(["sains", "antariksa", "sejarah", "psikologi", "kesehatan", "teknologi", "hewan", "alam", "finansial", "budaya", "rekayasa", "geografi", "mitos-fakta", ...Object.keys(LEGACY_CATEGORY)]);
  if (!allowed.has(category)) {
    return Response.json({ error: "Unsupported category", ideas: [] }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const response = await fetch("https://tokconnect.com/data/trends-markets/ID.json", {
      headers: { "Accept": "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) { await response.body?.cancel(); throw new Error("Trend source returned " + response.status); }
    const feed = JSON.parse(await readLimitedText(response, 3_000_000)) as TrendFeed;
    if (feed.market !== "ID" || typeof feed.retrievedOn !== "string" || typeof feed.hashtagsAsOf !== "string" || typeof feed.hashtags30AsOf !== "string" || !Array.isArray(feed.hashtags7) || !Array.isArray(feed.hashtags30)) {
      throw new Error("Trend source returned an unexpected data format");
    }

    const now = new Date();
    const snapshotTime = Date.parse(feed.retrievedOn);
    if (!Number.isFinite(snapshotTime) || snapshotTime > now.getTime() + 86_400_000 || now.getTime() - snapshotTime > 7 * 86_400_000) {
      throw new Error("Snapshot tren Indonesia sudah kedaluwarsa atau tanggal pembaruannya tidak valid. Data lama tidak akan ditampilkan sebagai tren terkini.");
    }
    const isWithinTrendWindow = (asOf: string, maxAgeDays: number) => {
      const timestamp = Date.parse(asOf);
      if (!Number.isFinite(timestamp)) return false;
      const ageDays = (now.getTime() - timestamp) / 86_400_000;
      return ageDays >= -1 && ageDays <= maxAgeDays;
    };
    const isValidTrendRecord = (item: unknown): item is TrendRecord => {
      if (!item || typeof item !== "object") return false;
      const record = item as Partial<TrendRecord>;
      return typeof record.name === "string" && record.name.length > 0 && record.name.length <= 120 &&
        typeof record.rank === "number" && Number.isFinite(record.rank) &&
        typeof record.posts === "number" && Number.isFinite(record.posts) &&
        typeof record.views === "number" && Number.isFinite(record.views);
    };
    const recordsByName = new Map<string, { item: TrendRecord; asOf: string; trendPeriod: string }>();
    if (isWithinTrendWindow(feed.hashtags30AsOf, 35)) {
      for (const item of feed.hashtags30.slice(0, 1000).filter(isValidTrendRecord)) recordsByName.set(item.name, { item, asOf: feed.hashtags30AsOf, trendPeriod: "30 hari" });
    }
    if (isWithinTrendWindow(feed.hashtagsAsOf, 10)) {
      for (const item of feed.hashtags7.slice(0, 1000).filter(isValidTrendRecord)) recordsByName.set(item.name, { item, asOf: feed.hashtagsAsOf, trendPeriod: "7 hari" });
    }
    if (!recordsByName.size) throw new Error("Trend source tidak memiliki data hashtag yang valid.");
    const records = [...recordsByName.values()];
    const toCandidate = (extraTerms: string[] = []) => records.map(({ item, asOf, trendPeriod }) => {
      const legacyAngle = ANGLES[item.name]?.category === legacyCategory ? { ...ANGLES[item.name], category } : null;
      const angle = legacyAngle || inferAngle(item.name, category, extraTerms);
      return angle ? toIdea(item, angle, asOf, trendPeriod, feed, now) : null;
    }).filter((idea): idea is NonNullable<typeof idea> => idea !== null);
    const minimumTrendScore = 60;
    const categoryCandidates = toCandidate();
    const fallbackCandidates = toCandidate(CATEGORY_SYNONYMS[category] || []);
    const categoryCandidateIds = new Set(categoryCandidates.map(idea => idea.id));
    const allMatchedById = new Map([...categoryCandidates, ...fallbackCandidates].map(idea => [idea.id, idea]));
    const allMatchedCandidates = [...allMatchedById.values()];
    const primaryIdeas = categoryCandidates.filter(idea => idea.score >= minimumTrendScore).sort((a,b) => b.score-a.score);
    let ideas = primaryIdeas.slice(0,5);
    let fallbackUsed = false;
    if (ideas.length < 3) {
      fallbackUsed = true;
      const existing = new Set(ideas.map(idea => idea.id));
      const fallbackIdeas = fallbackCandidates
        .filter(idea => !existing.has(idea.id) && idea.score >= minimumTrendScore)
        .sort((a,b) => b.score-a.score)
        .map(idea => ({ ...idea, trendLevel: "Tren Berkembang" as const }));
      ideas = [...ideas, ...fallbackIdeas].slice(0,5);
    }
    ideas = ideas.map(idea => ({ ...idea, trendLevel: idea.trendLevel || (idea.score >= 60 ? "Tren Populer" : "Tren Berkembang") }));
    const diagnostics = {
      validHashtags: records.length,
      categoryMatched: categoryCandidates.length,
      categoryRejected: Math.max(0, records.length - categoryCandidates.length),
      fallbackAdditionalMatches: [...fallbackCandidates].filter(idea => !categoryCandidateIds.has(idea.id)).length,
      matchedAtOrAboveThreshold: allMatchedCandidates.filter(idea => idea.score >= minimumTrendScore).length,
      rejectedByScore: allMatchedCandidates.filter(idea => idea.score < minimumTrendScore).length,
      returned: ideas.length,
    };

    return Response.json({
      category,
      market: "Indonesia",
      source: "TokConnect · data hashtag trending TikTok",
      fetchedAt: now.toISOString(),
      sourceSnapshot: feed.retrievedOn,
      trendDataAsOf: feed.hashtagsAsOf,
      threshold: minimumTrendScore,
      fallbackThreshold: minimumTrendScore,
      fallbackUsed,
      diagnostics,
      ideas,
    }, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
  } catch (error) {
    return Response.json({
      category,
      fetchedAt: new Date().toISOString(),
      ideas: [],
      error: error instanceof Error ? error.message : "Trend source unavailable",
    }, { status: 502, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
  }
}
