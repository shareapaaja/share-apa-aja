export type CuratedTrend = {
  id: string;
  title: string;
  hook: string;
  summary: string;
  format: string;
  reason: string;
  source: string;
  sourceUrl: string;
  checkedAt: string;
  viralVerified: boolean;
  evidenceUrl?: string;
};

/**
 * Editorial source of truth for TikTok trend ideas.
 * Only items with direct source evidence belong here. Do not infer virality
 * from popularity outside the selected market/time window.
 */
export const curatedTrends: Record<string, CuratedTrend[]> = {
  edukasi: [],
  teknologi: [],
  sains: [],
  sejarah: [],
  alam: [],
  hewan: [],
  kesehatan: [],
  finansial: [],
  gaming: [
    {
      id: "gaming-cc-silverpalace-20261222",
      title: "Bedah tren #silverpalace di kategori Games",
      hook: "Apa yang membuat #silverpalace muncul di daftar hashtag Games TikTok saat ini?",
      summary: "Jadikan kemunculan hashtag ini sebagai bahan observasi komunitas game: telusuri video terkait, konteks game yang dibahas, dan pola format kreator sebelum menentukan sudut konten. Jangan menganggapnya tren Indonesia karena tampilan Creative Center yang dapat diperiksa tidak menampilkan filter wilayah pada snapshot ini.",
      format: "Analisis tren gaming · observasi komunitas",
      reason: "Tercantum pada daftar Trending Now TikTok Creative Center dalam kategori Games. Status viral Indonesia belum diverifikasi.",
      source: "TikTok Creative Center · Trending Hashtags",
      sourceUrl: "https://ads.tiktok.com/creative/creativeCenter/trends/hashtag",
      checkedAt: "2026-12-22",
      viralVerified: false,
    },
  ],
  olahraga: [],
  budaya: [
    {
      id: "budaya-cc-punchthemonkey-20261222",
      title: "Fenomena #punchthemonkey dan budaya konten hewan",
      hook: "Kenapa cerita seekor monyet bisa menarik perhatian begitu besar di TikTok?",
      summary: "Bahas bagaimana karakter hewan, cerita emosional, dan respons komunitas membentuk percakapan viral. Gunakan hashtag ini sebagai pintu masuk analisis budaya internet, bukan klaim bahwa topiknya sedang tren khusus di Indonesia.",
      format: "Analisis budaya internet · storytelling",
      reason: "Tercantum pada daftar Trending Now TikTok Creative Center dalam kategori News & Entertainment. Status viral Indonesia belum diverifikasi.",
      source: "TikTok Creative Center · Trending Hashtags",
      sourceUrl: "https://ads.tiktok.com/creative/creativeCenter/trends/hashtag",
      checkedAt: "2026-12-22",
      viralVerified: false,
    },
    {
      id: "budaya-cc-punch-20261222",
      title: "Mengapa konten bertema #punch menarik perhatian?",
      hook: "Apa yang membuat konten dengan tema sederhana bisa memancing banyak interaksi?",
      summary: "Jadikan hashtag #punch sebagai studi awal untuk mengamati pola video, konteks pembuat konten, dan respons audiens. Hashtag ini sangat luas, sehingga konteks video perlu diperiksa sebelum membuat naskah.",
      format: "Bedah pola konten · explainer",
      reason: "Tercantum pada daftar Trending Now TikTok Creative Center dalam kategori News & Entertainment. Hashtag bersifat luas dan tidak boleh dipakai tanpa konteks video.",
      source: "TikTok Creative Center · Trending Hashtags",
      sourceUrl: "https://ads.tiktok.com/creative/creativeCenter/trends/hashtag",
      checkedAt: "2026-12-22",
      viralVerified: false,
    },
  ],
  kuliner: [],
  travel: [],
  misteri: [],
};
