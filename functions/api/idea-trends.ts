type TrendPoint = [string, number];
type TrendRecord = { rank: number; name: string; posts: number; views: number; curve?: TrendPoint[] };
type TrendFeed = { retrievedOn: string; market: string; hashtagsAsOf: string; hashtags30AsOf: string; hashtags7: TrendRecord[]; hashtags30: TrendRecord[] };

type Angle = { category: string; title: string; hook: string; summary: string; format: string; subcategories?: string[]; contextSource?: string; contextUrl?: string };

const ANGLES: Record<string, Angle> = {
  raport: { category: "psikologi", title: "Momen pembagian rapor: apa yang lebih penting dari angka?", hook: "Nilai rapor bagus itu penting, tapi apa yang sebenarnya perlu dirayakan?", summary: "Angkat tren pembagian rapor menjadi konten edukatif tentang proses belajar, perkembangan anak, dan cara orang tua memberi dukungan tanpa membandingkan.", format: "Edukasi · storytelling", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  science: { category: "sains", title: "Fakta sains di balik topik #science yang sedang ramai", hook: "Apa fakta ilmiah paling mengejutkan di balik tren ini?", summary: "Bangun explainer berbasis jurnal atau lembaga ilmiah tepercaya. Bedakan fakta teruji, hipotesis, dan spekulasi.", format: "Sains populer · fact check" },
  space: { category: "sains", title: "Fenomena antariksa yang sedang ramai dibahas", hook: "Apa yang sebenarnya terjadi di luar angkasa?", summary: "Jelaskan fenomena astronomi dengan data lembaga antariksa dan hindari klaim sensasional tanpa bukti.", format: "Astronomi · explainer" },
  astronomy: { category: "sains", title: "Membaca tren astronomi dengan penjelasan ilmiah", hook: "Apa yang bisa kita pelajari dari fenomena langit ini?", summary: "Gunakan sumber observatorium atau lembaga antariksa untuk memisahkan pengamatan dari interpretasi.", format: "Astronomi · explainer" },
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
  libursekolah: { category: "geografi", title: "Ide perjalanan singkat saat libur sekolah", hook: "Libur sekolah sebentar, tetapi ingin punya pengalaman yang berkesan ke mana?", summary: "Susun inspirasi perjalanan keluarga atau solo yang realistis dari sisi jarak, biaya, dan keselamatan. Verifikasi harga, akses, serta kondisi destinasi sebelum merekomendasikan.", format: "Travel · itinerary singkat" },
  travel: { category: "geografi", title: "Destinasi dan pengalaman perjalanan yang sedang tren", hook: "Apa yang perlu diketahui sebelum mengikuti tren perjalanan ini?", summary: "Verifikasi lokasi, biaya, akses, musim, dan keselamatan melalui sumber resmi destinasi sebelum menyarankan kunjungan.", format: "Travel · destination guide" },
  oralcare: { category: "kesehatan", title: "Kebiasaan oral care yang sering keliru", hook: "Apakah cara menyikat gigi yang biasa kita lakukan sudah benar?", summary: "Buat edukasi dasar tentang kebersihan mulut dengan merujuk panduan tenaga kesehatan; jangan memberi diagnosis atau klaim medis.", format: "Health explainer" },
  perlinsosdigital: { category: "finansial", title: "Memahami perlindungan sosial di era layanan digital", hook: "Bagaimana memastikan informasi bantuan sosial digital benar dan aman?", summary: "Jelaskan cara memeriksa informasi program perlindungan sosial melalui kanal resmi, mengenali tautan palsu, dan menjaga data pribadi. Jangan mengklaim kelayakan bantuan tanpa pemeriksaan resmi.", format: "Literasi finansial · layanan publik" },
  g20: { category: "finansial", title: "Apa arti pembahasan G20 bagi ekonomi sehari-hari?", hook: "Forum ekonomi global seperti G20 sebenarnya berdampak ke kehidupan kita lewat apa?", summary: "Buat explainer dasar tentang kerja sama ekonomi internasional, perdagangan, dan stabilitas keuangan dengan merujuk dokumen resmi G20. Hindari klaim kebijakan yang belum diputuskan.", format: "Ekonomi · explainer" },
  classmeeting: { category: "psikologi", title: "Mengapa class meeting jadi momen penting di sekolah?", hook: "Apakah kegiatan class meeting hanya soal lomba dan hiburan?", summary: "Angkat tren class meeting untuk membahas kerja sama, sportivitas, kreativitas, dan pembelajaran sosial di luar kelas.", format: "Edukasi · storytelling", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  selamathariguru: { category: "psikologi", title: "Hal sederhana yang membuat peran guru bermakna", hook: "Pelajaran apa dari seorang guru yang masih kita ingat sampai sekarang?", summary: "Buat cerita apresiasi guru yang berfokus pada pengalaman belajar dan dampak pendidikan, tanpa mengarang kutipan atau kisah nyata.", format: "Edukasi · human story", subcategories: ["Fakta sehari-hari", "Psikologi umum"] },
  libursemester: { category: "geografi", title: "Ide liburan singkat untuk mengisi libur semester", hook: "Libur semester datang, bagaimana merencanakan perjalanan yang hemat dan aman?", summary: "Susun inspirasi perjalanan berdasarkan waktu, anggaran, jarak, dan keselamatan. Verifikasi harga, akses, cuaca, serta aturan destinasi sebelum merekomendasikan.", format: "Travel · itinerary singkat" },
  farmpals: { category: "teknologi", title: "Mengapa #farmpals ramai di komunitas game?", hook: "Apa yang membuat game bertema farming menarik untuk dimainkan bersama?", summary: "Telusuri game dan konteks video yang memakai hashtag ini, lalu bahas mekanik, kolaborasi, dan komunitasnya. Verifikasi judul game sebelum menyebut fitur spesifik.", format: "Gaming · community analysis" },
  mlbbxatla: { category: "teknologi", title: "Membaca tren kolaborasi MLBB lewat #mlbbxatla", hook: "Apa yang membuat kolaborasi game ramai dibicarakan pemain?", summary: "Rangkum konten komunitas dan informasi kolaborasi hanya setelah detail event, karakter, serta tanggalnya dikonfirmasi dari kanal resmi game.", format: "Gaming · update" },
  mlbbfriendfest: { category: "teknologi", title: "Apa yang membuat event komunitas MLBB menarik?", hook: "Apakah event bermain bersama bisa mengubah cara pemain menikmati game?", summary: "Jadikan hashtag event sebagai pintu masuk untuk mengulas fitur dan aktivitas komunitas setelah memeriksa pengumuman resmi.", format: "Gaming · event explainer" },
  mlbbnewmode: { category: "teknologi", title: "Membedah mode baru yang ramai dibahas pemain MLBB", hook: "Apa yang perlu diketahui pemain sebelum mencoba mode permainan baru?", summary: "Buat panduan pemula berdasarkan informasi mode resmi dan rekaman gameplay yang dapat diperiksa.", format: "Gaming · tutorial" },
  mlbbcardbrawl: { category: "teknologi", title: "Mengapa format card-battle menarik perhatian pemain MLBB?", hook: "Apa strategi dasar yang membuat mode kartu terasa berbeda?", summary: "Jelaskan mekanik dan strategi hanya setelah memverifikasi mode serta aturan yang sedang dibicarakan komunitas.", format: "Gaming · strategy explainer" },
  promoguncang11: { category: "finansial", title: "Cara membaca promo besar tanpa terjebak belanja impulsif", hook: "Diskon besar belum tentu berarti kamu benar-benar hemat. Kenapa?", summary: "Gunakan percakapan promo sebagai pintu masuk edukasi membandingkan harga, menghitung kebutuhan, dan menghindari belanja impulsif.", format: "Literasi finansial · tips" },
  mlbbdori: { category: "teknologi", title: "Bedah percakapan komunitas MLBB di #mlbbdori", hook: "Apa yang membuat komunitas MLBB ramai membicarakan topik ini?", summary: "Telusuri konteks hashtag dan buat konten reaksi atau analisis gameplay. Verifikasi dulu istilah, event, dan karakter yang sedang dibahas.", format: "Gaming · community breakdown" },
  mlbbs43: { category: "teknologi", title: "Apa yang sedang dibicarakan pemain MLBB lewat #mlbbs43?", hook: "Apa konteks di balik hashtag MLBB yang sedang naik?", summary: "Buat rangkuman komunitas berdasarkan video terkait yang benar-benar membahas hashtag ini; jangan menebak arti kode tanpa verifikasi.", format: "Gaming · explainer" },
  silverpalace: { category: "teknologi", title: "Mengamati tren game #silverpalace", hook: "Apa yang membuat topik game ini ramai dibicarakan lintas pasar?", summary: "Jadikan hashtag sebagai pintu masuk riset video dan komunitas game. Pastikan game, event, dan konteksnya sebelum membuat klaim.", format: "Gaming · trend analysis" },
  kulgar: { category: "teknologi", title: "Mengurai komunitas dan format konten #kulgar", hook: "Format gaming seperti apa yang membuat penonton ikut terlibat?", summary: "Periksa video yang memakai hashtag ini, lalu bedah pola komentar, tantangan, dan momen gameplay yang paling sering diangkat.", format: "Gaming · community analysis" },
  copadelrey: { category: "sains", title: "Drama dan cerita di balik Copa del Rey", hook: "Mengapa satu pertandingan piala bisa menghadirkan cerita yang berbeda dari liga?", summary: "Angkat tren sepak bola menjadi explainer tentang format kompetisi, kejutan pertandingan, atau kisah klub dengan data pertandingan yang terverifikasi.", format: "Sports explainer" },
  masaindahlainnya: { category: "budaya", title: "Membaca tren cerita #masaindahlainnya", hook: "Mengapa cerita sederhana tentang masa lalu bisa terasa dekat bagi banyak orang?", summary: "Bedah unsur nostalgia, memori, dan storytelling yang membuat format kilas balik mudah dibagikan.", format: "Budaya populer · storytelling" },
  filmmasaindahlainnya: { category: "budaya", title: "Mengapa cerita film dan nostalgia kembali ramai?", hook: "Apa yang membuat penonton ingin mengulang cerita yang pernah mereka kenal?", summary: "Buat ulasan atau analisis cerita dengan fokus pada tema, karakter, dan respons penonton; hindari spoiler tanpa peringatan.", format: "Film · cultural analysis" },
  sundanese: { category: "budaya", title: "Mengangkat bahasa dan budaya Sunda lewat konten pendek", hook: "Ungkapan Sunda apa yang punya makna menarik untuk generasi sekarang?", summary: "Jadikan perhatian pada hashtag budaya sebagai inspirasi konten bahasa, tradisi, dan cerita lokal dengan pengecekan konteks budaya.", format: "Budaya lokal · explainer" },
  promomakan1212: { category: "kesehatan", title: "Fenomena promo makan: apakah murah selalu paling worth it?", hook: "Bagaimana cara memilih promo makanan yang benar-benar menguntungkan?", summary: "Gabungkan tren promo makanan dengan ulasan value, porsi, rasa, dan transparansi harga. Jangan membuat klaim kualitas tanpa pengalaman atau sumber.", format: "Kuliner · review explainer", contextSource: "TikTok Newsroom · TikTok Food Fest 2026", contextUrl: "https://newsroom.tiktok.com/tiktok-food-fest-2026-pertemukan-kreator-pelaku-usaha-dan-komunitas-kuliner-untuk-perkuat-pertumbuhan-industri-fb-indonesia?lang=id-ID" },
  avengersdoomsday: { category: "sejarah", title: "Teori dan petunjuk tersembunyi di Avengers: Doomsday", hook: "Petunjuk kecil apa yang mungkin punya arti besar dalam cerita berikutnya?", summary: "Buat teori penggemar berbasis materi resmi yang sudah dirilis. Pisahkan fakta, interpretasi, dan spekulasi secara jelas.", format: "Pop culture · fan theory" },
  mystery: { category: "sejarah", title: "Menyelidiki misteri yang sedang ramai dibicarakan", hook: "Apa yang sudah diketahui dan apa yang masih menjadi tanda tanya?", summary: "Pisahkan fakta terverifikasi, teori, dan rumor. Hindari menuduh orang atau mengarang kesimpulan.", format: "Misteri · investigasi ringan" },
  unsolvedmystery: { category: "sejarah", title: "Membedah misteri yang belum terpecahkan", hook: "Bukti apa yang benar-benar tersedia dalam kasus ini?", summary: "Gunakan sumber primer dan laporan tepercaya; jelaskan batas informasi dan hindari spekulasi yang merugikan pihak tertentu.", format: "Misteri · evidence breakdown" },
};

const CATEGORY_TERMS: Record<string, string[]> = {
  sains:["science","sains","physics","fisika","biology","biologi","chemistry","kimia","research","ilmiah","experiment","eksperimen","scientific","genetics","evolution"],
  antariksa:["space","antariksa","astronomy","astronomi","nasa","planet","galaxy","galaksi","universe","cosmos","telescope","teleskop","mars","moon","bulan","stars"],
  sejarah:["history","sejarah","heritage","museum","arkeologi","ancient","kerajaan","civilization","peradaban","artifact","artefak","timeline","2026recap"],
  psikologi:["psychology","psikologi","brain","otak","behavior","perilaku","emotion","emosi","memory","memori","mentalhealth","cognitive","kognitif","habit","kebiasaan"],
  kesehatan:["health","healthy","kesehatan","medis","medical","anatomy","anatomi","nutrition","nutrisi","wellness","sleep","tidur","oralcare","fitness"],
  teknologi:["tech","teknologi","digital","artificialintelligence","ai","gadget","android","iphone","robot","coding","startup","software","computer","komputer","cyber","algorithm"],
  hewan:["animal","animals","wildlife","satwa","hewan","kucing","cat","dog","anjing","fauna","bird","burung","mammal","mamalia","species"],
  alam:["nature","environment","climate","alam","lingkungan","bumi","earth","forest","hutan","ocean","laut","wildfire","cuaca","weather","ecosystem","ekosistem"],
  finansial:["finance","financial","finansial","money","uang","ekonomi","economy","bisnis","business","invest","investasi","bank","rupiah","crypto","bitcoin","saham","stock","inflation"],
  budaya:["culture","budaya","tradisi","anthropology","antropologi","art","seni","language","bahasa","heritage","festival","dance","tari","custom","adat"],
  rekayasa:["engineering","rekayasa","engineer","insinyur","machine","mesin","robotics","robotika","construction","konstruksi","infrastructure","infrastruktur","transport","transportasi","invention","penemuan"],
  geografi:["geography","geografi","geographic","peta","map","country","negara","continent","benua","mountain","gunung","river","sungai","island","pulau","landscape","topography"],
};
function inferAngle(name: string, category: string): Angle | null {
  const normalized = name.toLocaleLowerCase("id-ID").replace(/[^a-z0-9]/g, "");
  const terms = CATEGORY_TERMS[category] || [];
  if (!terms.some((term) => normalized.includes(term.replace(/[^a-z0-9]/g, "")))) return null;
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
    checkedAt: feed.retrievedOn,
    strongTrend: score >= 80,
    contextSource: angle.contextSource,
    contextUrl: angle.contextUrl,
    subcategories: angle.subcategories,
  };
}

export async function onRequestGet({ request }: { request: Request }): Promise<Response> {
  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "").toLowerCase();
  const allowed = new Set(["sains", "antariksa", "sejarah", "psikologi", "kesehatan", "teknologi", "hewan", "alam", "finansial", "budaya", "rekayasa", "geografi"]);
  if (!allowed.has(category)) {
    return Response.json({ error: "Unsupported category", ideas: [] }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  try {
    const response = await fetch("https://tokconnect.com/data/trends-markets/ID.json", {
      headers: { "Accept": "application/json" },
    });
    if (!response.ok) throw new Error("Trend source returned " + response.status);
    const feed = await response.json() as TrendFeed;
    if (feed.market !== "ID" || typeof feed.retrievedOn !== "string" || typeof feed.hashtagsAsOf !== "string" || typeof feed.hashtags30AsOf !== "string" || !Array.isArray(feed.hashtags7) || !Array.isArray(feed.hashtags30)) {
      throw new Error("Trend source returned an unexpected data format");
    }

    const now = new Date();
    const recordsByName = new Map<string, { item: TrendRecord; asOf: string; trendPeriod: string }>();
    for (const item of feed.hashtags30) recordsByName.set(item.name, { item, asOf: feed.hashtags30AsOf, trendPeriod: "30 hari" });
    for (const item of feed.hashtags7) recordsByName.set(item.name, { item, asOf: feed.hashtagsAsOf, trendPeriod: "7 hari" });
    const records = [...recordsByName.values()];
    const ideas = records
      .map(({ item, asOf, trendPeriod }) => {
        const angle = ANGLES[item.name]?.category === category ? ANGLES[item.name] : inferAngle(item.name, category);
        return angle ? toIdea(item, angle, asOf, trendPeriod, feed, now) : null;
      })
      .filter((idea): idea is NonNullable<typeof idea> => idea !== null)
      .filter((idea) => idea.score >= 60)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    return Response.json({
      category,
      market: "Indonesia",
      source: "TokConnect · data hashtag trending TikTok",
      fetchedAt: now.toISOString(),
      sourceSnapshot: feed.retrievedOn,
      trendDataAsOf: feed.hashtagsAsOf,
      threshold: 60,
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
