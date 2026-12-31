import { XMLParser, XMLValidator } from "fast-xml-parser";
import { buildSmartNewsQuery, isTrendNewsMatch, type TokConnectTrendItem } from "../lib/trendQueryExtractor";
interface Env {
  UNESCO_API_KEY?: string;
  THEMEALDB_API_KEY?: string;
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
}
type Feed = { source: string; url: string; broad?: boolean };
type FetchBudget = { remaining: number };
const LEGACY_CATEGORY: Record<string, string> = {
  "alam": "alam", "fesyen-kecantikan": "budaya", "gaya-hidup": "psikologi",
  "hewan-peliharaan": "hewan", "humor": "budaya", "kesehatan-kebugaran": "kesehatan",
  "konten-buatan-ai": "teknologi", "makanan-minuman": "budaya", "olahraga": "budaya",
  "perjalanan": "geografi", "seni-kreatif": "budaya", "tarian": "budaya",
};
const CATEGORY_RSSLY_PAGES: Record<string, string[]> = {
  "alam": ["science", "news", "health"],
  "fesyen-kecantikan": ["design", "lifestyle", "entertainment"],
  "gaya-hidup": ["lifestyle", "health", "finance", "security", "startups", "design"],
  "hewan-peliharaan": ["science", "health", "lifestyle"],
  "humor": ["entertainment", "gaming"],
  "kesehatan-kebugaran": ["health", "science", "sports"],
  "konten-buatan-ai": ["ai", "tech", "programming", "security", "startups"],
  "makanan-minuman": ["lifestyle", "health"],
  "olahraga": ["sports", "science"],
  "perjalanan": ["lifestyle", "news", "science"],
  "seni-kreatif": ["design", "entertainment", "lifestyle"],
  "tarian": ["entertainment", "design", "lifestyle"],
};
const CATEGORY_TERMS: Record<string, string[]> = {
  "alam": ["nature","environment","science","climate","earth","wildlife","nasa","mongabay","geography"],
  "fesyen-kecantikan": ["fashion","beauty","style","design","vogue","cosmetic"],
  "gaya-hidup": ["life","lifestyle","wellness","psychology","productivity","personal","habit","culture"],
  "hewan-peliharaan": ["pet","animal","wildlife","veterinary","cat","dog","science"],
  "humor": ["comic","comics","humor","humour","satire","xkcd","explosm","oatmeal"],
  "kesehatan-kebugaran": ["health","fitness","wellness","nutrition","medical","science","exercise"],
  "konten-buatan-ai": ["ai","artificial","machine learning","technology","programming","robot"],
  "makanan-minuman": ["food","cooking","recipe","culinary","nutrition","eater","bon appetit","serious eats","tasty"],
  "olahraga": ["sport","sports","football","soccer","basketball","tennis","cricket","motorsport","espn"],
  "perjalanan": ["travel","traveler","traveller","geography","destination","culture","lonely planet"],
  "seni-kreatif": ["art","design","creative","illustration","photography","music","craft"],
  "tarian": ["dance","dancing","choreography","performance","arts","culture"],
};
function stripMarkup(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, " ").trim();
}
type ApiIdea = { title: string; summary: string; url: string; source: string; publishedAt: string; sourceKind: "api"; trendTopic?: string; };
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
async function fetchJson(url: string, timeout = 6500, budget?: FetchBudget, rejectCrossOriginRedirect = false): Promise<any> {
  const { response } = await fetchPublicUrl(url, { headers: { Accept: "application/json", "User-Agent": "ShareApaAjaStudio/1.0" }, signal: AbortSignal.timeout(timeout) }, budget, rejectCrossOriginRedirect);
  if (!response.ok) { await response.body?.cancel(); throw new Error("HTTP " + response.status); }
  return JSON.parse(await readLimitedText(response, 1_000_000));
}
async function discoverApiIdeas(category: string, env: Env, budget: FetchBudget, trendTopics: string[]): Promise<{ ideas: ApiIdea[]; diagnostics: string[] }> {
  const ideas: ApiIdea[] = [];
  const diagnostics: string[] = [];
  const add = (title: unknown, summary: unknown, url: unknown, source: string, publishedAt = "", trendTopic = "") => {
    if (typeof title !== "string" || !title.trim() || typeof summary !== "string" || !summary.trim() || typeof url !== "string") return;
    const safeUrlValue = safePublicUrl(url)?.toString();
    if (!safeUrlValue) return;
    ideas.push({ title: title.trim().slice(0, 220), summary: summary.trim().slice(0, 900), url: safeUrlValue, source, publishedAt, sourceKind: "api", ...(trendTopic ? { trendTopic } : {}) });
  };
  const validTrendTopics = [...new Set(trendTopics.map((topic) => topic.replace(/^#/, "").replace(/[^\p{L}\p{N}\s_-]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80)).filter((topic) => topic.length >= 2))].slice(0, 3);
  const tasks: Array<{ name: string; run: () => Promise<void> }> = [];
  if (validTrendTopics.length) tasks.push({ name: "Wikipedia · konteks topik TikTok", run: async () => {
    for (const topic of validTrendTopics) {
      const endpoint = "https://id.wikipedia.org/w/api.php?action=query&list=search&srsearch=" + encodeURIComponent(topic) + "&srlimit=3&format=json&utf8=1";
      const data = await fetchJson(endpoint, 6500, budget);
      for (const item of data?.query?.search || []) add(item.title, (item.snippet || "").replace(/<[^>]+>/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&"), "https://id.wikipedia.org/wiki/" + encodeURIComponent(String(item.title).replace(/ /g, "_")), "Wikipedia API", "", topic);
    }
  }});
  else diagnostics.push("Wikipedia: dilewati karena tidak ada topik TikTok valid; kata kunci kategori tidak digunakan sebagai pengganti.");
  if (category === "alam") tasks.push({ name: "NASA APOD", run: async () => {
    const data = await fetchJson("https://science.nasa.gov/wp-json/wp/v2/apod-basic?per_page=5", 6500, budget);
    for (const item of Array.isArray(data) ? data : []) add(item.title?.rendered || item.title, item.excerpt?.rendered || item.description || item.content?.rendered || "", item.link || item.url, "NASA APOD", item.date || item.date_gmt || "");
  }});
  if (category === "humor") tasks.push({ name: "JokeAPI", run: async () => {
    const data = await fetchJson("https://v2.jokeapi.dev/joke/Any?safe-mode&type=single&amount=5", 6500, budget);
    const jokes = data.jokes || [data];
    for (const item of jokes) add("Joke: " + (item.category || "General"), item.joke || [item.setup, item.delivery].filter(Boolean).join(" — "), "https://v2.jokeapi.dev/", "JokeAPI");
    const official = await fetchJson("https://official-joke-api.appspot.com/random_ten", 6500, budget);
    for (const item of Array.isArray(official) ? official : []) add("Joke: " + (item.type || "General"), [item.setup, item.punchline].filter(Boolean).join(" — "), "https://official-joke-api.appspot.com/", "Official Joke API");
  }});
  const mealDbApiKey = env.THEMEALDB_API_KEY;
  if (category === "makanan-minuman" && mealDbApiKey) tasks.push({ name: "TheMealDB", run: async () => {
    const data = await fetchJson("https://www.themealdb.com/api/json/v1/" + encodeURIComponent(mealDbApiKey) + "/random.php", 6500, budget, true);
    for (const item of data.meals || []) add(item.strMeal, "Contoh hidangan dari " + (item.strArea || "berbagai budaya") + ". Kategori: " + (item.strCategory || "makanan") + ". Bahan utama: " + [item.strIngredient1, item.strIngredient2, item.strIngredient3].filter(Boolean).join(", ") + ".", item.strSource || "https://www.themealdb.com/", "TheMealDB");
  }});
  if (category === "olahraga") tasks.push({ name: "TheSportsDB", run: async () => {
    const data = await fetchJson("https://www.thesportsdb.com/api/v1/json/123/search_all_leagues.php?c=England&s=Soccer", 6500, budget);
    for (const item of (data.leagues || data.countries || []).slice(0, 5)) add("Liga " + item.strLeague, "Kompetisi " + (item.strSport || "olahraga") + " di " + (item.strCountry || "berbagai negara") + ". Data liga dapat menjadi titik awal untuk riset sejarah, atlet, dan sport science.", "https://www.thesportsdb.com/", "TheSportsDB");
  }});
  if (category === "seni-kreatif") tasks.push({ name: "The Met Museum", run: async () => {
    const data = await fetchJson("https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=art&hasImages=true&limit=5", 6500, budget);
    const ids = (data.objectIDs || []).slice(0, 4);
    const objects = await Promise.allSettled(ids.map((id: number) => fetchJson("https://collectionapi.metmuseum.org/public/collection/v1/objects/" + id, 6500, budget)));
    for (const result of objects) if (result.status === "fulfilled") {
      const item = result.value;
      add(item.title, [item.objectDate, item.medium, item.artistDisplayName, item.department].filter(Boolean).join(" · "), item.objectURL, "The Metropolitan Museum of Art");
    }
  }});
  if (category === "konten-buatan-ai") tasks.push({ name: "Hugging Face Daily Papers", run: async () => {
    const data = await fetchJson("https://huggingface.co/api/daily_papers", 6500, budget);
    for (const item of Array.isArray(data) ? data.slice(0, 6) : []) {
      const paper = item.paper || item;
      add(paper.title, paper.summary || paper.abstract || item.title || "Paper riset AI terbaru; buka halaman untuk membaca abstrak dan metodologi.", "https://huggingface.co/papers/" + (paper.id || item.id), "Hugging Face Daily Papers", item.date || "");
    }
  }});
  if (category === "perjalanan") tasks.push({ name: "REST Countries", run: async () => {
    const data = await fetchJson("https://restcountries.com/v3.1/region/asia?fields=name,capital,region,population,languages,cca3", 6500, budget);
    for (const item of (Array.isArray(data) ? data : []).slice(0, 5)) add(item.name?.common, "Fakta geografi: ibu kota " + (item.capital?.join(", ") || "tidak tercatat") + "; populasi sekitar " + Number(item.population || 0).toLocaleString("id-ID") + "; bahasa " + Object.values(item.languages || {}).join(", ") + ".", "https://restcountries.com/v3.1/alpha/" + String(item.cca3 || ""), "REST Countries");
  }});
  if (category === "tarian" && env.UNESCO_API_KEY) tasks.push({ name: "UNESCO Intangible Heritage", run: async () => {
    const { response } = await fetchPublicUrl("https://data.unesco.org/api/explore/v2.1/catalog/datasets/ich001/records?limit=10&where=title_en%20like%20%27%25dance%25%27", { headers: { Accept: "application/json", Authorization: "Apikey " + env.UNESCO_API_KEY }, signal: AbortSignal.timeout(6500) }, budget);
    if (!response.ok) { await response.body?.cancel(); throw new Error("HTTP " + response.status); }
    const data = JSON.parse(await readLimitedText(response, 750_000));
    for (const item of data.results || []) add(item.title_en, item.description_en || "Warisan budaya takbenda yang tercatat dalam basis data UNESCO.", "https://ich.unesco.org/en/lists", "UNESCO Intangible Cultural Heritage");
  }});
  const results = await Promise.allSettled(tasks.map(async task => { await task.run(); return task.name; }));
  results.forEach((result, index) => diagnostics.push(result.status === "fulfilled" ? result.value + ": berhasil" : tasks[index].name + ": " + (result.reason instanceof Error ? result.reason.message : "gagal")));
  const unique = new Map<string, ApiIdea>();
  for (const item of ideas) unique.set(item.url, item);
  return { ideas: [...unique.values()].slice(0, 8), diagnostics };
}
function normalizeFeedKey(value: string): string {
  const url = new URL(value);
  url.hash = "";
  url.hostname = url.hostname.toLowerCase();
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  const params = [...url.searchParams.entries()].sort(([a, av], [b, bv]) => a.localeCompare(b) || av.localeCompare(bv));
  url.search = "";
  for (const [key, val] of params) url.searchParams.append(key, val);
  return url.toString();
}
function safePublicUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port || !host ||
      host.includes(":") || /^\d+(?:\.\d+){3}$/.test(host) ||
      !host.includes(".") ||
      /(?:^|\.)(?:localhost|local|internal|home\.arpa|test|invalid|example|arpa|onion)$/.test(host)) return null;
    return url;
  } catch { return null; }
}
async function fetchPublicUrl(value: string, init: RequestInit = {}, budget?: FetchBudget, rejectCrossOriginRedirect = false): Promise<{ response: Response; url: string }> {
  let current = value;
  let requestInit = init;
  for (let hop = 0; hop <= 5; hop++) {
    const target = safePublicUrl(current);
    if (!target) throw new Error("URL tujuan tidak publik atau tidak diizinkan.");
    if (budget) {
      if (budget.remaining <= 0) throw new Error("Batas subrequest per pencarian tercapai.");
      budget.remaining -= 1;
    }
    const response = await fetch(target.toString(), { ...requestInit, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, url: target.toString() };
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || hop === 5) throw new Error("Pengalihan URL tidak valid atau melewati batas.");
    const next = new URL(location, target);
    if (next.origin !== target.origin) {
      if (rejectCrossOriginRedirect) throw new Error("Pengalihan lintas domain ditolak untuk URL ber-kredensial.");
      const headers = new Headers(requestInit.headers);
      headers.delete("authorization");
      headers.delete("proxy-authorization");
      headers.delete("cookie");
      requestInit = { ...requestInit, headers };
    }
    current = next.toString();
  }
  throw new Error("Terlalu banyak pengalihan URL.");
}
function validFeedUrl(value: string): string {
  return safePublicUrl(value)?.toString() || "";
}
async function discoverDirectoryFeeds(category: string, budget: FetchBudget): Promise<Feed[]> {
  const pages = CATEGORY_RSSLY_PAGES[category] || [];
  const rsslyResults = await Promise.allSettled(pages.map(async (page) => {
    const { response } = await fetchPublicUrl("https://rssly.io/feeds/" + page, { signal: AbortSignal.timeout(5000), headers: { Accept: "text/html" } }, budget);
    if (!response.ok) { await response.body?.cancel(); throw new Error("RSSly " + page + " HTTP " + response.status); }
    return { page, html: await readLimitedText(response, 450_000) };
  }));
  const discovered: Feed[] = [];
  for (const result of rsslyResults) {
    if (result.status !== "fulfilled") continue;
    const { page, html } = result.value;
    const sections = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>([\s\S]*?)(?=<h2|<footer|$)/gi)];
    for (const section of sections) {
      const source = stripMarkup(section[1]);
      const urls = [...section[2].matchAll(/(?:<code[^>]*>)?\s*(https?:\/\/[^\s<"'\u0060]+)(?:<\/code>)?/gi)].map((match) => validFeedUrl(match[1].replace(/&amp;/g, "&")));
      for (const feedUrl of urls) discovered.push({ source: source || page, url: feedUrl });
    }
  }
  try {
    const { response } = await fetchPublicUrl("https://feeder.co/knowledge-base/rss-content/popular-rss-feeds/", { signal: AbortSignal.timeout(6000), headers: { Accept: "text/html" } }, budget);
    if (response.ok) {
      const html = await readLimitedText(response, 450_000);
      const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']*(?:add-feed|feeds\/new)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)];
      const terms = CATEGORY_TERMS[category] || [];
      for (const match of links) {
        let feedUrl = "";
        try { feedUrl = new URL(match[1].replace(/&amp;/g, "&"), "https://feeder.co").searchParams.get("url") || ""; } catch { /* Ignore malformed directory links. */ }
        const source = stripMarkup(match[2]);
        if (feedUrl && terms.some((term) => source.toLowerCase().includes(term))) discovered.push({ source: source || "Feeder RSS", url: validFeedUrl(feedUrl) });
      }
    } else {
      await response.body?.cancel();
    }
  } catch { /* Feeder is optional; configured sources remain available. */ }
  const unique = new Map<string, Feed>();
  for (const feed of discovered) if (feed.url) unique.set(normalizeFeedKey(feed.url), feed);
  return [...unique.values()];
}
const CATEGORY_EXTRA_FEEDS: Record<string, Feed[]> = {
  "fesyen-kecantikan": [
    { source: "Vogue Business", url: "https://www.voguebusiness.com/rss" },
    { source: "Allure", url: "https://www.allure.com/feed/rss" },
  ],
  "gaya-hidup": [
    { source: "Lifehacker", url: "https://lifehacker.com/feed/rss" },
    { source: "Zen Habits", url: "https://zenhabits.net/feed/" },
  ],
  "hewan-peliharaan": [
    { source: "PetMD", url: "https://www.petmd.com/rss.xml" },
    { source: "ScienceDaily Animals", url: "https://www.sciencedaily.com/rss/plants_animals.xml" },
  ],
  "humor": [
    { source: "xkcd", url: "https://xkcd.com/atom.xml" },
    { source: "The Oatmeal", url: "https://feeds.feedburner.com/oatmealfeed" },
  ],
  "kesehatan-kebugaran": [
    { source: "ScienceDaily Health", url: "https://www.sciencedaily.com/rss/top/health.xml" },
  ],
  "konten-buatan-ai": [
    { source: "OpenAI News", url: "https://openai.com/news/rss.xml" },
    { source: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml" },
  ],
  "makanan-minuman": [
    { source: "Bon Appetit", url: "https://www.bonappetit.com/feed/rss" },
    { source: "Eater", url: "https://www.eater.com/rss/index.xml" },
  ],
  "olahraga": [
    { source: "ESPN", url: "https://www.espn.com/espn/rss/news" },
    { source: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
  ],
  "perjalanan": [
    { source: "Atlas Obscura", url: "https://www.atlasobscura.com/feeds/latest" },
  ],
  "seni-kreatif": [
    { source: "Colossal", url: "https://www.thisiscolossal.com/feed/" },
  ],
  "tarian": [
    { source: "Dance Magazine", url: "https://www.dancemagazine.com/feed/" },
    { source: "UNESCO Intangible Heritage", url: "https://ich.unesco.org/en/news?rss=1" },
  ],
};
const COMMON_FEEDS: Feed[] = [
  {source:"ANTARA Terkini",url:"https://www.antaranews.com/rss/terkini.xml",broad:true},
  {source:"CNN Indonesia",url:"https://www.cnnindonesia.com/rss",broad:true},
  {source:"Detik Berita",url:"https://news.detik.com/berita/rss",broad:true},
  {source:"Republika",url:"https://www.republika.co.id/rss",broad:true},
  {source:"Kumparan",url:"https://lapi.kumparan.com/v2.0/rss/",broad:true},
  {source:"Liputan6",url:"https://feed.liputan6.com/rss/news",broad:true},
  {source:"RRI",url:"https://www.rri.co.id/rss",broad:true},
  {source:"CNA Indonesia",url:"https://www.cna.id/api/v1/rss-outbound-feed?_format=xml",broad:true},
  {source:"BBC Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true},
  {source:"BBC World",url:"https://feeds.bbci.co.uk/news/world/rss.xml",broad:true},
  {source:"BBC Science & Environment",url:"https://feeds.bbci.co.uk/news/science_and_environment/rss.xml",broad:true},
  {source:"BBC Technology",url:"https://feeds.bbci.co.uk/news/technology/rss.xml",broad:true},
  {source:"BBC Health",url:"https://feeds.bbci.co.uk/news/health/rss.xml",broad:true},
  {source:"Tempo Nasional",url:"https://rss.tempo.co/nasional",broad:true},
  {source:"Tempo Bisnis",url:"https://rss.tempo.co/bisnis",broad:true},
  {source:"Kompas Nasional",url:"https://nasional.kompas.com/rss",broad:true},
  {source:"CNBC Indonesia",url:"https://www.cnbcindonesia.com/rss",broad:true},
  {source:"Kontan",url:"https://www.kontan.co.id/rss",broad:true},
  {source:"Okezone",url:"https://www.okezone.com/rss",broad:true},
  {source:"Tribunnews",url:"https://www.tribunnews.com/rss",broad:true},
  {source:"Sindonews",url:"https://nasional.sindonews.com/rss",broad:true},
  {source:"VOI",url:"https://www.voi.id/rss",broad:true},
  {source:"Media Indonesia",url:"https://mediaindonesia.com/feed",broad:true},
  {source:"JawaPos Nasional",url:"https://www.jawapos.com/nasional/rss",broad:true},
  {source:"Suara News",url:"https://www.suara.com/rss/news",broad:true},
  {source:"ScienceDaily All",url:"https://www.sciencedaily.com/rss/all.xml",broad:true},
  {source:"Phys.org",url:"https://phys.org/rss-feed/",broad:true},
];
const FEEDS: Record<string, Feed[]> = {
  sains: [
    {source:"ANTARA Iptek",url:"https://megapolitan.antaranews.com/rss/iptek.xml"},
    {source:"ScienceDaily Science",url:"https://www.sciencedaily.com/rss/top/science.xml"},
    {source:"ScienceDaily Technology",url:"https://www.sciencedaily.com/rss/top/technology.xml"},
    {source:"Phys.org Science",url:"https://phys.org/rss-feed/"},
    {source:"Scientific American",url:"https://rss.sciam.com/ScientificAmerican-Global"},
    {source:"BBC Science",url:"https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"},
  ],
  antariksa: [
    {source:"NASA News",url:"https://www.nasa.gov/news-release/feed/"},
    {source:"ScienceDaily Space",url:"https://www.sciencedaily.com/rss/space_time.xml"},
    {source:"BBC Science",url:"https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"},
    {source:"Phys.org Space",url:"https://phys.org/rss-feed/space-news/"},
  ],
  sejarah: [
    {source:"ANTARA Cerita Sejarah",url:"https://makassar.antaranews.com/rss/artikel-cerita-sejarah.xml"},
    {source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},
    {source:"BBC History",url:"https://feeds.bbci.co.uk/news/world/rss.xml",broad:true},
  ],
  psikologi: [
    {source:"ScienceDaily Mind & Brain",url:"https://www.sciencedaily.com/rss/mind_brain.xml"},
    {source:"BBC Health",url:"https://feeds.bbci.co.uk/news/health/rss.xml"},
    {source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml",broad:true},
  ],
  kesehatan: [
    {source:"ANTARA Kesehatan",url:"https://sulteng.antaranews.com/rss/humaniora-kesehatan-lingkungan-hidup.xml"},
    {source:"ScienceDaily Health",url:"https://www.sciencedaily.com/rss/health_medicine.xml"},
    {source:"BBC Health",url:"https://feeds.bbci.co.uk/news/health/rss.xml"},
    {source:"Phys.org Health",url:"https://phys.org/rss-feed/medicine-news/"},
  ],
  teknologi: [
    {source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},
    {source:"CNBC Indonesia",url:"https://www.cnbcindonesia.com/tech/rss"},
    {source:"BBC Technology",url:"https://feeds.bbci.co.uk/news/technology/rss.xml"},
    {source:"ScienceDaily Technology",url:"https://www.sciencedaily.com/rss/top/technology.xml"},
    {source:"Phys.org Technology",url:"https://phys.org/rss-feed/technology-news/"},
  ],
  hewan: [
    {source:"ANTARA Flora & Fauna",url:"https://bengkulu.antaranews.com/rss/flora-fauna.xml"},
    {source:"ScienceDaily Plants & Animals",url:"https://www.sciencedaily.com/rss/plants_animals.xml"},
    {source:"BBC Science",url:"https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"},
    {source:"Phys.org Biology",url:"https://phys.org/rss-feed/biology-news/"},
  ],
  alam: [
    {source:"ANTARA Warta Bumi",url:"https://www.antaranews.com/rss/warta-bumi.xml"},
    {source:"ANTARA Lingkungan",url:"https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml"},
    {source:"ScienceDaily Environment",url:"https://www.sciencedaily.com/rss/top/environment.xml"},
    {source:"BBC Science & Environment",url:"https://feeds.bbci.co.uk/news/science_and_environment/rss.xml"},
    {source:"Mongabay Indonesia",url:"https://www.mongabay.co.id/feed"},
    {source:"NASA Earth",url:"https://www.nasa.gov/earth/feed/"},
  ],
  finansial: [
    {source:"ANTARA Ekonomi Finansial",url:"https://www.antaranews.com/rss/ekonomi-finansial.xml"},
    {source:"ANTARA Ekonomi Bisnis",url:"https://www.antaranews.com/rss/ekonomi-bisnis.xml"},
    {source:"ANTARA Ekonomi",url:"https://www.antaranews.com/rss/ekonomi.xml"},
    {source:"CNBC Indonesia",url:"https://www.cnbcindonesia.com/news/rss"},
    {source:"Kontan Keuangan",url:"https://rss.kontan.co.id/news/keuangan"},
    {source:"Kontan Nasional",url:"https://rss.kontan.co.id/news/nasional"},
    {source:"Tempo Bisnis",url:"https://rss.tempo.co/bisnis"},
    {source:"BBC Business",url:"https://feeds.bbci.co.uk/news/business/rss.xml"},
  ],
  budaya: [
    {source:"ANTARA Seni Budaya",url:"https://sulteng.antaranews.com/rss/humaniora-seni-budaya.xml"},
    {source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},
    {source:"Republika",url:"https://www.republika.co.id/rss",broad:true},
    {source:"BBC Culture & Arts",url:"https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml"},
  ],
  rekayasa: [
    {source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},
    {source:"ANTARA Iptek",url:"https://megapolitan.antaranews.com/rss/iptek.xml"},
    {source:"ScienceDaily Engineering",url:"https://www.sciencedaily.com/rss/matter_energy/engineering.xml"},
    {source:"NASA Technology",url:"https://www.nasa.gov/technology/feed/"},
    {source:"Phys.org Engineering",url:"https://phys.org/rss-feed/technology-news/"},
  ],
  geografi: [
    {source:"ANTARA Warta Bumi",url:"https://www.antaranews.com/rss/warta-bumi.xml"},
    {source:"ANTARA Lingkungan",url:"https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml"},
    {source:"BBC World",url:"https://feeds.bbci.co.uk/news/world/rss.xml"},
    {source:"NASA Earth",url:"https://www.nasa.gov/earth/feed/"},
    {source:"ScienceDaily Earth & Climate",url:"https://www.sciencedaily.com/rss/earth_climate.xml"},
  ],
};
const KEYWORDS: Record<string,string[]> = {

  "alam":["alam","lingkungan","iklim","hutan","laut","samudra","ekosistem","konservasi","bencana alam","perubahan iklim","pemanasan global","nature","environment","climate","forest","ocean","ecosystem","wildlife","earth"],
  "fesyen-kecantikan":["fesyen","fashion","kecantikan","beauty","kosmetik","perawatan kulit","skincare","makeup","gaya berpakaian","desain busana","fashion industry"],
  "gaya-hidup":["gaya hidup","kebiasaan","produktivitas","pengembangan diri","keseimbangan hidup","relasi","kesejahteraan","wellness","lifestyle","habit","personal growth","psychology"],
  "hewan-peliharaan":["hewan peliharaan","kucing","anjing","kelinci","burung","ikan hias","perawatan hewan","kesehatan hewan","veteriner","pet","pets","cat","dog","animal welfare"],
  "humor":["humor","komedi","lucu","satir","kartun","komik","comic","comics","humour","satire","xkcd"],
  "kesehatan-kebugaran":["kesehatan","kebugaran","nutrisi","gizi","olahraga","aktivitas fisik","tidur","kesehatan mental","fitness","health","wellness","exercise","nutrition"],
  "konten-buatan-ai":["kecerdasan buatan","artificial intelligence","generative ai","ai","machine learning","model bahasa","robotika","teknologi generatif","prompt"],
  "makanan-minuman":["makanan","minuman","kuliner","resep","masakan","nutrisi","pangan","food","cooking","recipe","culinary","nutrition"],
  "olahraga":["olahraga","atlet","kompetisi","pertandingan","sepak bola","basket","tenis","renang","lari","sport","sports","football","soccer","basketball","tennis"],
  "perjalanan":["perjalanan","wisata","pariwisata","destinasi","budaya lokal","geografi","travel","tourism","destination","traveling","travelling"],
  "seni-kreatif":["seni","kreatif","desain","ilustrasi","fotografi","musik","kerajinan","art","creative","design","illustration","photography","craft"],
  "tarian":["tari","tarian","penari","koreografi","seni pertunjukan","budaya tari","dance","dancing","choreography","performing arts"],

  sains:["sains","ilmiah","riset","penelitian","ilmuwan","fisika","kimia","biologi","eksperimen","laboratorium","jurnal ilmiah","penemuan ilmiah","mikroorganisme","genetika","evolusi","science","scientist","research","study","discovery"],
  antariksa:["antariksa","luar angkasa","astronomi","planet","bintang","galaksi","lubang hitam","nasa","teleskop","orbit","asteroid","komet","bulan","mars","eksoplanet","kosmos","space","astronomy","rocket","satellite"],
  sejarah:["sejarah","arkeologi","museum","warisan sejarah","kerajaan","peradaban","fosil","situs purbakala","artefak","kolonial","naskah kuno","manuskrip","sejarah indonesia","history","archaeology","ancient","civilization"],
  psikologi:["psikologi","perilaku manusia","perilaku sosial","kognitif","emosi","memori","ingatan","kebiasaan","motivasi","kepribadian","kesehatan mental","neurosains","otak manusia","bias kognitif","psychology","brain","mental health","behavior"],
  kesehatan:["kesehatan","medis","dokter","rumah sakit","penyakit","gizi","nutrisi","vaksin","obat","pasien","pengobatan","anatomi","organ tubuh","fungsi tubuh","tidur","kebugaran","health","medical","medicine","disease","hospital"],
  teknologi:["teknologi","digital","internet","aplikasi","gadget","ponsel","kecerdasan buatan","artificial intelligence","inovasi digital","startup","software","robot","komputer","siber","perangkat","algoritma","technology","artificial intelligence","cyber","robotics"],
  hewan:["hewan","satwa","fauna","habitat","konservasi satwa","spesies","mamalia","burung","ikan","reptil","kucing","anjing","satwa liar","perilaku hewan","evolusi hewan","animal","wildlife","species","mammal","bird"],
  finansial:["ekonomi","keuangan","rupiah","bank","bisnis","pasar keuangan","investasi","inflasi","saham","kripto","crypto","bitcoin","pajak","perbankan","suku bunga","literasi keuangan","uang","economy","finance","market","investment","inflation","stock","currency"],
  budaya:["budaya","tradisi","antropologi","bahasa","warisan budaya","tari tradisional","adat","masyarakat adat","sosiologi","kebiasaan masyarakat","ritual","seni budaya","culture","tradition","heritage","anthropology","art"],
  rekayasa:["rekayasa","teknik","insinyur","mesin","konstruksi","infrastruktur","transportasi","kendaraan listrik","jembatan","pesawat","energi terbarukan","material baru","teknologi terapan","robotika","engineering","engineer","construction","infrastructure","electric vehicle"],
  geografi:["geografi","geografis","peta","benua","negara","wilayah","pegunungan","sungai","danau","gurun","pulau","selat","samudra","topografi","bentang alam","populasi dunia","geography","continent","mountain","river","island","ocean","earthquake","volcano"],
};
function normalizeText(value:string):string {
 return value.toLocaleLowerCase("id-ID").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").replace(/\s+/g," ").trim();
}
function termMatches(text:string,term:string):boolean {
 const normalizedText=" "+normalizeText(text)+" ", normalizedTerm=normalizeText(term);
 return normalizedText.includes(" "+normalizedTerm+" ");
}
function headlineSimilarity(a: string, b: string): number {
 const left = new Set(normalizeText(a).split(" ").filter(token => token.length > 2));
 const right = new Set(normalizeText(b).split(" ").filter(token => token.length > 2));
 if (!left.size || !right.size) return 0;
 let intersection = 0;
 for (const token of left) if (right.has(token)) intersection++;
 return intersection / (left.size + right.size - intersection);
}
function publisherTrust(source:string):number {
 const name=source.toLocaleLowerCase("id-ID");
 if(name.includes("antara")||name.includes("bbc")||name.includes("cna")||name.includes("nasa")||name.includes("sciencedaily")||name.includes("phys.org")||name.includes("scientific american")||name.includes("mongabay")||name.includes("nature")||name.includes("npr")||name.includes("reuters")||name.includes("associated press")||name.includes("kff health")||name.includes("stat news")||name.includes("deepmind")||name.includes("berkeley")||name.includes("mit news"))return 4;
 if(name.includes("tempo")||name.includes("kompas")||name.includes("cnn")||name.includes("cnbc")||name.includes("kontan")||name.includes("rri")||name.includes("republika")||name.includes("guardian")||name.includes("al jazeera")||name.includes("france24")||name.includes("dw news")||name.includes("new york times")||name.includes("abc news")||name.includes("nbc news")||name.includes("science")||name.includes("live science")||name.includes("new scientist")||name.includes("quanta")||name.includes("psychology today"))return 3;
 if(name.includes("detik")||name.includes("kumparan")||name.includes("liputan6")||name.includes("okezone")||name.includes("tribun")||name.includes("sindonews")||name.includes("voi")||name.includes("media indonesia")||name.includes("jawapos")||name.includes("suara")||name.includes("techcrunch")||name.includes("wired")||name.includes("ars technica")||name.includes("the verge")||name.includes("creative boom")||name.includes("creative bloq"))return 2;
 return 1;
}
function relevance(item:{title:string;summary:string},category:string) {
 const terms=KEYWORDS[category]||[];
 const titleHits=terms.filter(term=>termMatches(item.title,term));
 const summaryHits=terms.filter(term=>termMatches(item.summary,term));
 const score=titleHits.length*6+summaryHits.length*2;
 return {relevant:titleHits.length>0||summaryHits.length>=2,score,matches:[...new Set([...titleHits,...summaryHits])].slice(0,6)};
}
function decode(value:string):string {
 return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ")
 .replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">")
 .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16))).replace(/\s+/g," ").trim();
}
function tag(raw:string,name:string):string {
 const safe=name.replace(":","\\:");
 const match=raw.match(new RegExp("<(?:[\\w.-]+:)?"+safe+"(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?"+safe+">","i"));
 return match?decode(match[1]):"";
}
const rssXmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", textNodeName: "#text", parseTagValue: false, trimValues: true, processEntities: true, isArray: (name) => ["item", "entry"].includes(name.toLowerCase().split(":").pop() || "") });
function parseFeed(xml: string, feed: Feed) {
 if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("RSS/Atom DTD and entity declarations are not supported.");
 const validation = XMLValidator.validate(xml);
 if (validation !== true) throw new Error("Malformed RSS/Atom XML.");
 const parsed = rssXmlParser.parse(xml);
 const channel = parsed?.rss?.channel || parsed?.feed || parsed?.["rdf:RDF"] || parsed;
 const rawItems = channel?.item || channel?.entry || parsed?.["rdf:RDF"]?.item || [];
 const entries = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
 const text = (value: any): string => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object") return String(value["#text"] ?? value["__cdata"] ?? "");
  return "";
 };
 return entries.map((entry: any) => {
  const links = Array.isArray(entry.link) ? entry.link : entry.link ? [entry.link] : [];
  const alternate = links.find((link: any) => !link["@_rel"] || link["@_rel"] === "alternate") || links[0];
  const href = typeof alternate === "object" ? alternate["@_href"] : text(alternate);
  const url = href || text(entry.guid);
  const safeArticleUrl = safePublicUrl(url)?.toString() || "";
  const summary = text(entry.description) || text(entry.summary) || text(entry["content:encoded"]) || text(entry.content) || text(entry.encoded);
  const publishedAt = text(entry.pubDate) || text(entry.published) || text(entry.updated) || text(entry["dc:date"]) || text(entry.date);
  return { title: text(entry.title), summary: stripMarkup(summary).slice(0, 1200), url: safeArticleUrl, publishedAt, source: text(entry.source) || feed.source, sourceUrl: feed.url };
}).filter((item: any) => item.title && item.url);
}
function json(data:unknown,status=200):Response {
 return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, max-age=0","CDN-Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}

function fallbackSearchTopic(headline: string): string {
 const cleaned = headline
  .replace(/\s+[|–—-]\s+[^|–—-]{2,80}$/u, "")
  .replace(/\[[^\]]*\]|\([^)]*\)/g, " ")
  .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
  .replace(/\s+/g, " ").trim();
 const words = cleaned.split(" ").filter(Boolean);
 return words.slice(0, Math.min(6, Math.max(3, words.length))).join(" ");
}
function isValidSearchTopic(value: unknown): value is string {
 if (typeof value !== "string") return false;
 const words = value.trim().split(/\s+/).filter(Boolean);
 return words.length >= 3 && words.length <= 6 && value.length <= 90 &&
  !/[.!?]/.test(value) && !/^bagaimana|^cara\s/i.test(value.trim());
}
async function summarizeNewsTopics(items: Array<{ title: string; source: string }>, env: Env): Promise<Array<{ searchTopic: string; trendLabel: string }>> {
 const fallback = items.map(item => ({ searchTopic: fallbackSearchTopic(item.title), trendLabel: "Sorotan Berita" }));
 if (!env.AI || !items.length) return fallback;
 try {
  const result = await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
   messages: [
    { role: "system", content: [
     "Kamu adalah editor topik berita untuk kreator Indonesia.",
     "Ringkas setiap judul berita nyata menjadi frasa topik 3–6 kata, seperti 'pembaruan xrp', 'gamis lebaran 2027', atau 'AI tolak klaim asuransi'.",
     "Jangan ubah kejadian, entitas, angka, lokasi, atau makna. Jangan ubah menjadi pertanyaan atau how-to.",
     "Jangan menambahkan fakta, popularitas, atau klaim tren yang tidak ada pada judul.",
     "Pertahankan indeks input. Keluarkan JSON saja: { items: [{ index: 0, searchTopic: '...', trendLabel: 'Sorotan Berita' }] }"
    ].join("\n") },
    { role: "user", content: JSON.stringify(items.map((item,index)=>({index,title:item.title,source:item.source}))) }
   ],
   temperature: 0.1,
   max_tokens: Math.min(1400, 120 + items.length * 90)
  });
  const raw = String(result?.response || result?.result?.response || "");
  const start = raw.indexOf("{"), end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return fallback;
  const parsed = JSON.parse(raw.slice(start,end+1));
  if (!Array.isArray(parsed?.items)) return fallback;
  const mapped = new Map<number,string>();
  for (const entry of parsed.items) {
   if (Number.isInteger(entry?.index) && entry.index >= 0 && entry.index < items.length && isValidSearchTopic(entry.searchTopic)) {
    mapped.set(entry.index, entry.searchTopic.trim().replace(/\s+/g," "));
   }
  }
  return fallback.map((item,index)=>({...item,searchTopic:mapped.get(index)||item.searchTopic}));
 } catch {
  return fallback;
 }
}

export const onRequestGet: PagesFunction<Env> = async ({request, env}) => {
 const url=new URL(request.url),category=(url.searchParams.get("category")||"").toLowerCase(),focus=normalizeText(url.searchParams.get("q")||""),trendContext=(url.searchParams.get("trend")||"").slice(0,6000),trendTopics:string[]=[];
 let trendItems: TokConnectTrendItem[] = [];
 try {
  const parsed = JSON.parse(trendContext);
  if (Array.isArray(parsed)) trendItems = parsed.slice(0, 5).filter((item:any) => item && typeof item === "object").map((item:any) => ({
   hashtag: typeof item.hashtag === "string" ? item.hashtag.slice(0,120) : "",
   description: typeof item.description === "string" ? item.description.slice(0,700) : "",
   sampleCaptions: Array.isArray(item.sampleCaptions) ? item.sampleCaptions.filter((value:any)=>typeof value==="string").slice(0,5).map((value:string)=>value.slice(0,240)) : [],
   categoryLabel: typeof item.categoryLabel === "string" ? item.categoryLabel.slice(0,80) : category
  })).filter(item => item.hashtag || item.description || item.sampleCaptions?.length);
 } catch { /* Older clients may still send legacy title/hook text; do not treat template copy as trend context. */ }
 const smartNewsQuery = trendItems.map(item => buildSmartNewsQuery(item)).filter(Boolean).slice(0,3).join(" ");
 const hasTrendQuery = Boolean(smartNewsQuery.trim());
 const legacyCategory=LEGACY_CATEGORY[category] || category;
 const feeds=FEEDS[legacyCategory];
 if(!feeds)return json({category,error:"Unsupported category",news:[]},400);
 const fetchedAt=new Date().toISOString();
 const fetchBudget: FetchBudget = { remaining: 44 };
 const directoryFeeds=await discoverDirectoryFeeds(category, fetchBudget);
 const selectedFeeds=[...new Map([...(CATEGORY_EXTRA_FEEDS[category] || []),...feeds,...COMMON_FEEDS.slice(0, 6),...directoryFeeds,...COMMON_FEEDS.slice(6)].map(feed=>[normalizeFeedKey(feed.url),feed])).values()].slice(0, 18);
 const results: PromiseSettledResult<{source:string;items:ReturnType<typeof parseFeed>}>[] = [];
 for (let offset = 0; offset < selectedFeeds.length; offset += 5) {
  const batch = await Promise.allSettled(selectedFeeds.slice(offset, offset + 5).map(async feed=>{
  const { response } = await fetchPublicUrl(feed.url,{headers:{Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9,*/*;q=0.5","User-Agent":"ShareApaAjaNewsBot/1.0 (+https://share-apa-aja.pages.dev)"} ,signal:AbortSignal.timeout(8500)}, fetchBudget);
  if(!response.ok){await response.body?.cancel();throw new Error("HTTP "+response.status);}
  const xml=await readLimitedText(response, 500_000);
  if(!xml.trim()||!/<(?:[\w.-]+:)?(?:rss|feed|rdf:RDF)\b/i.test(xml))throw new Error("Invalid RSS/Atom");
  return {source:feed.source,items:parseFeed(xml,feed)};
 }));
  results.push(...batch);
 }
 const good=results.filter((x):x is PromiseFulfilledResult<{source:string;items:ReturnType<typeof parseFeed>}>=>x.status==="fulfilled");
 const failedSources=results.flatMap((result,index)=>result.status==="rejected"?[selectedFeeds[index].source]:[]);
 const allItems=good.flatMap(x=>x.value.items);
 let googleNewsFallbackUsed = false;
 const fallbackCheckNow = Date.now();
 const usableCategoryItems = allItems.filter(item => {
  const date = Date.parse(item.publishedAt);
  const ageHours = (fallbackCheckNow - date) / 3600000;
  return relevance(item, category).relevant && Number.isFinite(date) && ageHours >= -3 && ageHours <= 168;
 }).length;
 const evergreenCategories = new Set(["alam","gaya-hidup","konten-buatan-ai","seni-kreatif","perjalanan","psikologi","sains","sejarah","budaya","geografi","rekayasa"]);
 let allow30DayArchive = false;
 const categoryQuery: Record<string,string> = {
  "alam":"alam lingkungan iklim fenomena alam", "fesyen-kecantikan":"fesyen kecantikan fashion beauty",
  "gaya-hidup":"gaya hidup kebiasaan produktivitas", "hewan-peliharaan":"hewan peliharaan kucing anjing",
  "humor":"humor komedi", "kesehatan-kebugaran":"kesehatan kebugaran nutrisi",
  "konten-buatan-ai":"kecerdasan buatan artificial intelligence", "makanan-minuman":"makanan minuman kuliner",
  "olahraga":"olahraga atlet sport", "perjalanan":"perjalanan wisata geografi budaya",
  "seni-kreatif":"seni kreatif desain seniman", "tarian":"tarian dance koreografi budaya"
 };
 const runGoogleNewsFallback = async (windowLabel: "7d" | "30d", overrideQuery = "") => {
  const query = overrideQuery || smartNewsQuery || categoryQuery[category] || category;
  const searchUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(query + " when:" + windowLabel) + "&hl=id&gl=ID&ceid=ID:id";
  const { response } = await fetchPublicUrl(searchUrl,{headers:{Accept:"application/rss+xml, application/xml;q=0.9,*/*;q=0.5","User-Agent":"ShareApaAjaStudio/1.0"},signal:AbortSignal.timeout(7000)}, fetchBudget);
  if (!response.ok) { await response.body?.cancel(); throw new Error("HTTP " + response.status); }
  const xml = await readLimitedText(response, 500_000);
  if (XMLValidator.validate(xml) !== true) throw new Error("Malformed Google News RSS XML.");
  const items = parseFeed(xml,{source:"Google News RSS Indonesia",url:searchUrl});
  allItems.push(...items);
  return items;
 };
 if (usableCategoryItems < 3 || hasTrendQuery) {
  googleNewsFallbackUsed = true;
  try {
   await runGoogleNewsFallback("7d");
   const sevenDayMatches = allItems.filter(item => {
    const ageHours = (Date.now() - Date.parse(item.publishedAt)) / 3600000;
    return Number.isFinite(ageHours) && ageHours >= -3 && ageHours <= 168 && (hasTrendQuery ? isTrendNewsMatch(item.title + " " + item.summary, smartNewsQuery) : relevance(item, category).relevant);
   }).length;
   if (sevenDayMatches < 3) {
    const broadCategoryQuery = categoryQuery[category] || category;
    if (normalizeText(broadCategoryQuery) !== normalizeText(smartNewsQuery)) {
     await runGoogleNewsFallback("7d", broadCategoryQuery);
    }
   }
   const refreshedSevenDayMatches = allItems.filter(item => {
    const ageHours = (Date.now() - Date.parse(item.publishedAt)) / 3600000;
    return Number.isFinite(ageHours) && ageHours >= -3 && ageHours <= 168 && relevance(item, category).relevant;
   }).length;
   if (refreshedSevenDayMatches < 3 && evergreenCategories.has(category)) {
    allow30DayArchive = true;
    await runGoogleNewsFallback("30d", categoryQuery[category] || category);
   }
  } catch (error) { failedSources.push("Google News RSS fallback" + (error instanceof Error ? ": " + error.message : ": gagal")); }
 }
 const now=Date.now();
 const candidates=allItems.map(item=>{
  const match=relevance(item,KEYWORDS[category] ? category : legacyCategory),trust=publisherTrust(item.source),date=Date.parse(item.publishedAt);
  const ageHours=Number.isFinite(date)?(now-date)/3600000:Infinity;
  const freshnessHours=Math.max(0,ageHours);
  const contextMatch = hasTrendQuery && isTrendNewsMatch(item.title+" "+item.summary, smartNewsQuery);
  const relevant = hasTrendQuery ? contextMatch : match.relevant;
  return {...item,relevanceScore:match.score,matchedTerms:hasTrendQuery ? [] : match.matches,publisherScore:trust,ageHours:freshnessHours,ageDays:Number.isFinite(freshnessHours)?Math.round(freshnessHours/24*10)/10:null,
   freshnessTier:freshnessHours<=48?"fresh":freshnessHours<=168?"archive": "evergreen",relevant};
 }).filter(item=>item.relevant&&Number.isFinite(item.ageHours)&&item.ageHours>=-3&&item.ageHours<=(allow30DayArchive?720:168))
 .filter(item=>!focus||normalizeText(item.title+" "+item.summary).includes(focus));
 const seenUrls=new Set<string>();
 const unique: typeof candidates = [];
 for (const item of candidates) {
  const canonical=item.url.toLowerCase().replace(/[?#].*$/,"").replace(/\/$/,"");
  if (seenUrls.has(canonical)) continue;
  const duplicate = unique.find(existing => headlineSimilarity(existing.title,item.title) >= 0.82);
  if (duplicate) {
   const names = (duplicate as typeof duplicate & { alsoReportedBy?: string[] }).alsoReportedBy || [];
   if (item.source && item.source !== duplicate.source && !names.includes(item.source)) {
    (duplicate as typeof duplicate & { alsoReportedBy?: string[] }).alsoReportedBy = [...names,item.source].slice(0,5);
   }
   continue;
  }
  seenUrls.add(canonical);
  unique.push(item);
 }
 const apiDiscovery=await discoverApiIdeas(category, env, fetchBudget, []);
 const fresh=unique.filter(item=>item.ageHours<=48).sort((a,b)=>a.ageHours-b.ageHours||b.publisherScore-a.publisherScore||b.relevanceScore-a.relevanceScore);
 const archive=unique.filter(item=>item.ageHours>48).sort((a,b)=>a.ageHours-b.ageHours||b.publisherScore-a.publisherScore||b.relevanceScore-a.relevanceScore);
 const selected=fresh.length>=3?fresh.slice(0,7):[...fresh,...archive.slice(0,Math.max(0,7-fresh.length))].slice(0,7);
 const topicLabels = await summarizeNewsTopics(selected.map(item=>({title:item.title,source:item.source})), env);
 const news=selected.map((item,index)=>({...item, searchTopic:topicLabels[index]?.searchTopic || fallbackSearchTopic(item.title), trendLabel:topicLabels[index]?.trendLabel || "Sorotan Berita", originalHeadline:item.title, freshnessLabel:item.freshnessTier==="fresh"?"Terbaru · ≤48 jam":item.ageHours<=168?"Arsip terbaru · 2–7 hari":"Referensi evergreen · ≤30 hari"}));
 const sourcesSucceeded=good.filter(result=>result.value.items.length>0).map(result=>result.value.source);
 if (category === "makanan-minuman" && !env.THEMEALDB_API_KEY) apiDiscovery.diagnostics.push("TheMealDB: belum diaktifkan; perlu API key produksi dan pemeriksaan lisensi.");
 if (category === "tarian" && !env.UNESCO_API_KEY) apiDiscovery.diagnostics.push("UNESCO DataHub: belum diaktifkan; perlu API key untuk akses API.");
 return json({category,fetchedAt,googleNewsFallbackUsed,smartNewsQuery,trendContextUsed:hasTrendQuery,evergreenFallbackUsed:allow30DayArchive&&unique.some(item=>item.ageHours>168),apiSources:apiDiscovery.diagnostics,apiIdeas:apiDiscovery.ideas,subrequestsRemaining:fetchBudget.remaining,directoryFeedsDiscovered:directoryFeeds.length,sourcesAttempted:selectedFeeds.length,sourcesSucceeded,failedSources,sourceCount:good.length,rawItems:allItems.length,matchedItems:unique.length,freshCount:fresh.length,archiveCount:archive.length,newsCount:news.length,maxResults:7,freshnessPolicy:allow30DayArchive?"Prioritas 48 jam; cadangan 2–7 hari; topik edukasi/evergreen dapat memakai referensi relevan hingga 30 hari.":"Prioritas 48 jam; cadangan maksimal 7 hari. Artikel tidak relevan atau tanpa tanggal valid dikecualikan.",news});
};
