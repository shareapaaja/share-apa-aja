import { XMLValidator } from "fast-xml-parser";
import { buildSmartNewsQuery } from "../lib/trendQueryExtractor";
interface Env {
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<{ response?: string; [key: string]: unknown }> };
}
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
type ResearchSource = { title: string; publisher: string; url: string; publishedAt: string; text: string };
type FetchBudget = { remaining: number };
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
}
function clean(value: unknown, max: number): string { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
function extractJson(result: any): any {
  const candidates: string[] = [];
  if (result?.response && typeof result.response === "object" && !Array.isArray(result.response)) return result.response;
  if (typeof result?.response === "string") candidates.push(result.response);
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content === "string") candidates.push(content);
  if (Array.isArray(content)) {
    for (const part of content) if (typeof part?.text === "string") candidates.push(part.text);
  }
  if (typeof result?.generated_text === "string") candidates.push(result.generated_text);
  if (typeof result?.output_text === "string") candidates.push(result.output_text);
  for (const raw of candidates) {
    const text = raw.replace(/^\`\`\`(?:json)?\s*/i, "").replace(/\s*\`\`\`$/, "").trim();
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
    } catch {
      const first = text.indexOf("{");
      if (first >= 0) {
        let depth = 0, inString = false, escaped = false;
        for (let i = first; i < text.length; i += 1) {
          const ch = text[i];
          if (inString) {
            if (escaped) escaped = false;
            else if (ch === "\\\\") escaped = true;
            else if (ch === '"') inString = false;
          } else if (ch === '"') inString = true;
          else if (ch === "{") depth += 1;
          else if (ch === "}" && --depth === 0) {
            try {
              const parsed = JSON.parse(text.slice(first, i + 1));
              if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
            } catch {}
            break;
          }
        }
      }
    }
  }
  throw new Error("Respons Gemma tidak berisi objek JSON yang valid pada field respons yang tersedia.");
}
function asString(value: unknown, max = 1200): string { return clean(value, max); }
function asStringArray(value: unknown, maxItems = 8): string[] {
  return Array.isArray(value) ? value.slice(0, maxItems).map((item) => clean(item, 500)).filter(Boolean) : [];
}
function decodeHtml(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;/gi, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, " ").trim();
}
function tag(raw: string, name: string): string {
  const safe = name.replace(":", "\\:");
  const match = raw.match(new RegExp("<(?:[\\w.-]+:)?" + safe + "(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?" + safe + ">", "i"));
  return match ? decodeHtml(match[1]) : "";
}

async function readLimitedText(response: { headers: Headers; body: ReadableStream<Uint8Array> | null }, maxBytes: number, allowTruncate = false): Promise<string> {
  const declaredLength = Number(response.headers.get("content-length"));
  if (!allowTruncate && Number.isFinite(declaredLength) && declaredLength > maxBytes) {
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
      const remaining = maxBytes - total;
      if (value.byteLength > remaining) {
        if (!allowTruncate) {
          await reader.cancel();
          throw new Error("Respons sumber melewati batas ukuran yang diizinkan.");
        }
        if (remaining > 0) chunks.push(value.slice(0, remaining));
        total = maxBytes;
        await reader.cancel();
        break;
      }
      chunks.push(value);
      total += value.byteLength;
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return new TextDecoder().decode(bytes);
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
async function fetchPublicUrl(value: string, init: RequestInit = {}, budget?: FetchBudget): Promise<{ response: Response; url: string }> {
  let current = value;
  let requestInit = init;
  for (let hop = 0; hop <= 5; hop++) {
    const target = safePublicUrl(current);
    if (!target) throw new Error("URL tujuan tidak publik atau tidak diizinkan.");
    if (budget) {
      if (budget.remaining <= 0) throw new Error("Batas subrequest per riset tercapai.");
      budget.remaining -= 1;
    }
    const response = await fetch(target.toString(), { ...requestInit, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return { response, url: target.toString() };
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location || hop === 5) throw new Error("Pengalihan URL tidak valid atau melewati batas.");
    const next = new URL(location, target);
    if (next.origin !== target.origin) {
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
function safeUrl(value: string): string {
  return safePublicUrl(value)?.toString() || "";
}
function extractArticle(html: string): string {
  const jsonBodies: string[] = [];
  for (const match of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const parsed = JSON.parse(match[1]);
      const visit = (value: any) => {
        if (!value || typeof value !== "object") return;
        if (typeof value.articleBody === "string") jsonBodies.push(value.articleBody);
        if (Array.isArray(value)) value.forEach(visit); else Object.values(value).forEach(visit);
      };
      visit(parsed);
    } catch { /* Ignore malformed publisher metadata. */ }
  }
  const articleMatch = html.match(/<(article|main)\b[^>]*>([\s\S]*?)<\/\1>/i);
  const selected = articleMatch?.[2] || "";
  const paragraphBlocks = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((match) => match[1]);
  const cleanBlocks = (value: string) => decodeHtml(value.replace(/<(?:script|style|nav|footer|header|aside|form)\b[^>]*>[\s\S]*?<\/(?:script|style|nav|footer|header|aside|form)>/gi, " "));
  const paragraphText = paragraphBlocks.map(cleanBlocks).filter((value) => value.length > 35).join(" ");
  const candidates = [...jsonBodies.map(cleanBlocks), cleanBlocks(selected), paragraphText].filter((value) => value.length >= 350);
  if (candidates.length) return candidates.sort((x, y) => y.length - x.length)[0].slice(0, 9000);
  const description = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i)?.[1] || "";
  return decodeHtml(description).slice(0, 1200);
}
function publisherFromUrl(value: string, fallback: string): string {
  try { return new URL(value).hostname.replace(/^www\./, ""); } catch { return fallback; }
}
function errorLabel(error: unknown): string {
  if (error instanceof Error) return (error.name + (error.message && error.message !== error.name ? ": " + error.message : "")).slice(0, 180);
  return "FetchError";
}
function extractReaderArticle(value: string): string {
  return value
    .replace(/^Title:.*$/gim, " ")
    .replace(/^URL Source:.*$/gim, " ")
    .replace(/^Markdown Content:\s*/im, " ")
    .replace(/^##?\s*(?:Navigation|Related Articles|Recommended Stories).*$/gim, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`{1,3}/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 9000);
}
function registrableDomain(value: string): string {
  const labels = value.toLowerCase().replace(/^www\./, "").replace(/\.$/, "").split(".").filter(Boolean);
  if (labels.length < 2) return labels[0] || value.toLowerCase();
  const multiLabelSuffixes = new Set([
    "co.id", "go.id", "ac.id", "or.id", "sch.id", "web.id", "mil.id", "net.id", "biz.id",
    "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "net.au", "org.au", "edu.au", "gov.au",
    "co.nz", "org.nz", "net.nz", "com.sg", "com.my", "com.ph", "com.br", "com.mx", "com.tr",
    "com.cn", "com.tw", "com.hk", "co.in", "net.in", "org.in", "co.za", "org.za", "com.ar",
    "com.co", "com.pe", "com.ve", "com.ua", "com.pl", "com.es", "com.fr", "com.de", "com.it"
  ]);
  const suffix = labels.slice(-2).join(".");
  return labels.slice(-(multiLabelSuffixes.has(suffix) ? 3 : 2)).join(".");
}
function parseGoogleNews(xml: string): Array<{ title: string; url: string; publisher: string; publishedAt: string }> {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map((match) => {
    const raw = match[1], linkMatch = raw.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const sourceMatch = raw.match(/<source[^>]*>([\s\S]*?)<\/source>/i);
    return { title: tag(raw, "title"), url: safeUrl(decodeHtml(linkMatch?.[1] || "")), publisher: decodeHtml(sourceMatch?.[1] || ""), publishedAt: tag(raw, "pubDate") };
  }).filter((item) => item.title && item.url);
}
function parseBingNews(xml: string): Array<{ title: string; url: string; publisher: string; publishedAt: string }> {
  if (!/<item\b/i.test(xml)) return [];
  return [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match) => {
    const raw = match[1];
    const rawLink = tag(raw, "link");
    let articleUrl = rawLink;
    try {
      const parsed = new URL(rawLink);
      const target = parsed.searchParams.get("url");
      if (target) articleUrl = target;
    } catch { /* Keep the feed link if it is already a publisher URL. */ }
    return {
      title: tag(raw, "title"),
      url: safeUrl(articleUrl),
      publisher: tag(raw, "Source") || tag(raw, "source") || "Bing News",
      publishedAt: tag(raw, "pubDate"),
    };
  }).filter((item) => item.title && item.url);
}


type SearchCandidate = { title: string; url: string; publisher: string; publishedAt: string; summary?: string };
function parsePublisherFeed(xml: string, publisher: string): SearchCandidate[] {
  const blocks = [...xml.matchAll(/<(?:[\w.-]+:)?item(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?item>/gi)].map((m) => m[1]);
  const entries = blocks.length ? blocks : [...xml.matchAll(/<(?:[\w.-]+:)?entry(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?entry>/gi)].map((m) => m[1]);
  return entries.map((raw) => {
    const links = [...raw.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi)];
    const alternate = links.find((m) => /rel=["']alternate["']/i.test(m[1])) || links.find((m) => /href=/i.test(m[1]));
    const href = alternate?.[1].match(/href=["']([^"']+)["']/i)?.[1] || "";
    const linkText = raw.match(/<(?:[\w.-]+:)?link[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?link>/i)?.[1] || "";
    return {
      title: tag(raw, "title"),
      url: safeUrl(href || decodeHtml(linkText)),
      publisher,
      publishedAt: tag(raw, "pubDate") || tag(raw, "published") || tag(raw, "updated") || tag(raw, "date"),
      summary: tag(raw, "description") || tag(raw, "summary") || tag(raw, "content:encoded"),
    };
  }).filter((item) => item.title && item.url);
}
function fallbackPublisherFeeds(category: string): Array<{ publisher: string; url: string }> {
  const value = category.toLowerCase();
  if (/fesyen|fashion|kecantikan|beauty/.test(value)) return [
    { publisher: "Allure", url: "https://www.allure.com/feed/rss" },
    { publisher: "Page Six", url: "https://pagesix.com/feed/" },
    { publisher: "Vogue", url: "https://www.vogue.com/feed/rss" },
    { publisher: "Vogue Business", url: "https://www.voguebusiness.com/rss" },
    { publisher: "WWD", url: "https://wwd.com/feed/" },
    { publisher: "Creative Boom", url: "https://www.creativeboom.com/feed/" },
  ];
  if (/gaya hidup|lifestyle|kebiasaan/.test(value)) return [
    { publisher: "Lifehacker", url: "https://lifehacker.com/feed/rss" },
    { publisher: "Zen Habits", url: "https://zenhabits.net/feed/" },
    { publisher: "Psychology Today", url: "https://www.psychologytoday.com/us/front/feed" },
    { publisher: "Apartment Therapy", url: "https://www.apartmenttherapy.com/main.rss" },
    { publisher: "The Guardian Health", url: "https://www.theguardian.com/society/health/rss" },
  ];
  if (/hewan peliharaan|pet|kucing|anjing/.test(value)) return [
    { publisher: "PetMD", url: "https://www.petmd.com/rss.xml" },
    { publisher: "ScienceDaily Animals", url: "https://www.sciencedaily.com/rss/plants_animals.xml" },
    { publisher: "Mongabay", url: "https://news.mongabay.com/feed/" },
    { publisher: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Phys.org Biology", url: "https://phys.org/rss-feed/biology-news/" },
  ];
  if (/humor|komedi|lucu|satir/.test(value)) return [
    { publisher: "xkcd", url: "http://xkcd.com/atom.xml" },
    { publisher: "The Oatmeal", url: "http://feeds.feedburner.com/oatmealfeed" },
    { publisher: "Explosm", url: "http://feeds.feedburner.com/Explosm" },
  ];
  if (/makanan|minuman|kuliner|food|cooking/.test(value)) return [
    { publisher: "Bon Appetit", url: "https://www.bonappetit.com/feed/rss" },
    { publisher: "Eater", url: "https://www.eater.com/rss/index.xml" },
    { publisher: "Epicurious", url: "https://www.epicurious.com/feed/rss" },
    { publisher: "Serious Eats", url: "http://feeds.feedburner.com/seriouseatsfeaturesvideos" },
    { publisher: "BuzzFeed Tasty", url: "https://www.buzzfeed.com/tasty.xml" },
  ];
  if (/olahraga|sports|atlet/.test(value)) return [
    { publisher: "ESPN", url: "https://www.espn.com/espn/rss/news" },
    { publisher: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
    { publisher: "CBS Sports", url: "https://www.cbssports.com/rss/headlines/" },
    { publisher: "Sky Sports", url: "https://www.skysports.com/rss/12040" },
    { publisher: "The Guardian Sport", url: "https://www.theguardian.com/uk/sport/rss" },
    { publisher: "Yahoo Sports", url: "https://sports.yahoo.com/rss/" },
  ];
  if (/perjalanan|travel|wisata|destinasi/.test(value)) return [
    { publisher: "Atlas Obscura", url: "https://www.atlasobscura.com/feeds/latest" },
    { publisher: "Conde Nast Traveler", url: "https://www.cntraveler.com/feed/rss" },
    { publisher: "The Points Guy", url: "https://thepointsguy.com/feed/" },
    { publisher: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
    { publisher: "The Guardian World", url: "https://www.theguardian.com/world/rss" },
  ];
  if (/seni kreatif|art|design|ilustrasi/.test(value)) return [
    { publisher: "Colossal", url: "https://www.thisiscolossal.com/feed/" },
    { publisher: "Abduzeedo", url: "https://abduzeedo.com/rss.xml" },
    { publisher: "Creative Bloq", url: "https://www.creativebloq.com/feed" },
    { publisher: "Creative Boom", url: "https://www.creativeboom.com/feed/" },
  ];
  if (/tarian|dance|koreografi/.test(value)) return [
    { publisher: "Dance Magazine", url: "https://www.dancemagazine.com/feed/" },
    { publisher: "BBC Culture & Arts", url: "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml" },
    { publisher: "The Guardian Culture", url: "https://www.theguardian.com/culture/rss" },
    { publisher: "Colossal", url: "https://www.thisiscolossal.com/feed/" },
    { publisher: "The Conversation", url: "https://theconversation.com/global/articles.atom" },
  ];
  if (/konten buatan ai|artificial intelligence|generative ai/.test(value)) return [
    { publisher: "OpenAI News", url: "https://openai.com/news/rss.xml" },
    { publisher: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml" },
    { publisher: "DeepMind Blog", url: "https://deepmind.google/blog/rss.xml" },
    { publisher: "Google AI Blog", url: "https://blog.google/technology/ai/rss/" },
    { publisher: "AWS Machine Learning", url: "https://aws.amazon.com/blogs/machine-learning/feed/" },
    { publisher: "BAIR Blog", url: "https://bair.berkeley.edu/blog/feed.xml" },
  ];
  if (/sains|science|eksperimen/.test(value)) return [
    { publisher: "ScienceDaily Science", url: "https://www.sciencedaily.com/rss/top/science.xml" },
    { publisher: "Scientific American", url: "https://rss.sciam.com/ScientificAmerican-Global" },
    { publisher: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Phys.org Science", url: "https://phys.org/rss-feed/" },
  ];
  if (/antariksa|space|astronomi/.test(value)) return [
    { publisher: "ScienceDaily Space", url: "https://www.sciencedaily.com/rss/space_time.xml" },
    { publisher: "NASA", url: "https://www.nasa.gov/news-release/feed/" },
    { publisher: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Phys.org Space", url: "https://phys.org/rss-feed/space-news/" },
  ];
  if (/kesehatan|health|tubuh/.test(value)) return [
    { publisher: "ScienceDaily Health", url: "https://www.sciencedaily.com/rss/health_medicine.xml" },
    { publisher: "BBC Health", url: "https://feeds.bbci.co.uk/news/health/rss.xml" },
    { publisher: "Scientific American", url: "https://rss.sciam.com/ScientificAmerican-Global" },
    { publisher: "Phys.org Medicine", url: "https://phys.org/rss-feed/medicine-news/" },
  ];
  if (/teknologi|technology|kecerdasan/.test(value)) return [
    { publisher: "ScienceDaily Technology", url: "https://www.sciencedaily.com/rss/top/technology.xml" },
    { publisher: "BBC Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
    { publisher: "Scientific American", url: "https://rss.sciam.com/ScientificAmerican-Global" },
    { publisher: "Phys.org Technology", url: "https://phys.org/rss-feed/technology-news/" },
  ];
  if (/hewan|satwa|animal/.test(value)) return [
    { publisher: "ScienceDaily Animals", url: "https://www.sciencedaily.com/rss/plants_animals.xml" },
    { publisher: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Mongabay", url: "https://news.mongabay.com/feed/" },
    { publisher: "Phys.org Biology", url: "https://phys.org/rss-feed/biology-news/" },
  ];
  if (/alam|lingkungan|environment/.test(value)) return [
    { publisher: "ScienceDaily Environment", url: "https://www.sciencedaily.com/rss/top/environment.xml" },
    { publisher: "BBC Environment", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Mongabay", url: "https://www.mongabay.co.id/feed" },
    { publisher: "NASA Earth", url: "https://www.nasa.gov/earth/feed/" },
  ];
  if (/sejarah|history|peradaban/.test(value)) return [
    { publisher: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
    { publisher: "Smithsonian Magazine", url: "https://www.smithsonianmag.com/rss/latest_articles/" },
    { publisher: "Archaeology Magazine", url: "https://www.archaeology.org/feed" },
    { publisher: "ScienceDaily", url: "https://www.sciencedaily.com/rss/top/science.xml" },
  ];
  if (/psikologi|perilaku|psychology/.test(value)) return [
    { publisher: "ScienceDaily Mind & Brain", url: "https://www.sciencedaily.com/rss/mind_brain.xml" },
    { publisher: "BBC Health", url: "https://feeds.bbci.co.uk/news/health/rss.xml" },
    { publisher: "Scientific American", url: "https://rss.sciam.com/ScientificAmerican-Global" },
    { publisher: "Phys.org Psychology", url: "https://phys.org/rss-feed/psychology-news/" },
  ];
  if (/finansial|ekonomi|keuangan|finance/.test(value)) return [
    { publisher: "BBC Business", url: "https://feeds.bbci.co.uk/news/business/rss.xml" },
    { publisher: "CNBC Indonesia", url: "https://www.cnbcindonesia.com/rss" },
    { publisher: "Kontan", url: "https://www.kontan.co.id/rss" },
    { publisher: "Reuters", url: "https://www.reutersagency.com/feed/" },
  ];
  if (/budaya|culture|sosial/.test(value)) return [
    { publisher: "BBC Culture", url: "https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml" },
    { publisher: "Smithsonian Magazine", url: "https://www.smithsonianmag.com/rss/latest_articles/" },
    { publisher: "The Conversation", url: "https://theconversation.com/global/articles.atom" },
    { publisher: "ANTARA Humaniora", url: "https://www.antaranews.com/rss/humaniora.xml" },
  ];
  if (/rekayasa|engineering|penemuan/.test(value)) return [
    { publisher: "ScienceDaily Engineering", url: "https://www.sciencedaily.com/rss/matter_energy/engineering.xml" },
    { publisher: "BBC Technology", url: "https://feeds.bbci.co.uk/news/technology/rss.xml" },
    { publisher: "NASA Technology", url: "https://www.nasa.gov/technology/feed/" },
    { publisher: "Phys.org Technology", url: "https://phys.org/rss-feed/technology-news/" },
  ];
  if (/geografi|geography|dunia/.test(value)) return [
    { publisher: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
    { publisher: "NASA Earth", url: "https://www.nasa.gov/earth/feed/" },
    { publisher: "ScienceDaily Earth", url: "https://www.sciencedaily.com/rss/earth_climate.xml" },
    { publisher: "Mongabay", url: "https://www.mongabay.co.id/feed" },
  ];
  return [
    { publisher: "ScienceDaily", url: "https://www.sciencedaily.com/rss/all.xml" },
    { publisher: "BBC Science", url: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml" },
    { publisher: "Scientific American", url: "https://rss.sciam.com/ScientificAmerican-Global" },
    { publisher: "Phys.org", url: "https://phys.org/rss-feed/" },
  ];
}
function researchRisk(category: string, title: string, summary: string): { highRisk: boolean; reason: string } {
  const categoryText = category.toLowerCase();
  const topicText = (title + " " + summary).toLowerCase();
  if (/kesehatan|health|medical|medis/.test(categoryText)) return { highRisk: true, reason: "topik kesehatan/medis" };
  if (/\b(?:diagnos(?:is|a)|treatment|pengobatan|obat|medication|clinical trial|uji klinis|vaksin|vaccine|penyakit|disease|gejala|symptom|medical advice|terapi|therapy)\b/i.test(topicText)) return { highRisk: true, reason: "klaim kesehatan/medis" };
  if (/\b(?:election|pemilu|pilpres|politik|political|government|pemerintah|parliament|parlemen|president|presiden|minister|menteri|war|perang|conflict|konflik|invasion|invasi|military|militer|terror|teror|terrorism|terorisme|attack|serangan|bombing|pengeboman|shooting|penembakan|massacre|pembantaian|murder|pembunuhan|court ruling|putusan pengadilan|coup|kudeta|disaster|bencana|earthquake|gempa|flood|banjir|eruption|erupsi|fatal|tewas|killed|casualties|korban)\b/i.test(topicText)) return { highRisk: true, reason: "berita keras atau isu sensitif" };
  return { highRisk: false, reason: "topik umum" };
}
function buildCoreSearchQuery(title: string, summary: string): string {
  const stop = new Set(["what","is","the","a","an","and","or","of","to","for","on","in","all","over","behind","with","from","this","that","how","why","does","work","makeup","artist","favorite","slathered","staple","secret","hollywood","sets","bagaimana","mengapa","kenapa","apakah","benarkah","bagaimanakah","kerja","mode","apa","yang","dan","atau","dari","untuk","pada","dengan","tentang","ini","itu","adalah","sebagai","cara","fakta"]);
  const tokens = (value: string) => value.normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu," ").split(/\s+/).filter((word) => word.length > 2 && !stop.has(word.toLowerCase()));
  const selected: string[] = [];
  for (const word of [...tokens(title), ...tokens(summary)]) {
    if (!selected.some((item) => item.toLowerCase() === word.toLowerCase())) selected.push(word);
    if (selected.length >= 3) break;
  }
  return selected.join(" ") || title.split(/\s+/).slice(0,3).join(" ");
}
function candidateMayBeRelated(articleText: string, targetText: string): boolean {
  const stop = new Set(["makeup","artist","favorite","slathered","secret","staple","hollywood","sets","what","about","with","from","this","that","yang","untuk","dari","pada","dengan","tentang"]);
  const tokens = (value: string) => [...new Set(value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3 && !stop.has(word)))];
  const target = tokens(targetText);
  const candidate = new Set(tokens(articleText));
  const shared = target.filter((word) => candidate.has(word));
  return shared.some((word) => word.length >= 6) || shared.length >= 2;
}

// A publisher article must match the selected idea, not merely share broad words.
function sourceMatchesSelectedIdea(selectedTitle: string, selectedSummary: string, articleTitle: string, articleText: string): boolean {
  const stop = new Set([
    "bagaimana","mengapa","kenapa","apakah","benarkah","benar","cara","kerja","mode","tentang","dengan","untuk","dari","pada","yang","dan","atau","ini","itu","bisa","akan","dapat","lebih","dalam","sebuah","saat","ketika","selama","serta","agar","oleh","karena",
    "internet","teknologi","technology","science","sains","fakta","dunia","baru","utama","efektif","sinyal","sistem","menggunakan","membuat","menjadi","adalah"
  ]);
  const tokens = (value: string) => [...new Set(value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4 && !stop.has(word)))];
  const titleAnchors = tokens(selectedTitle);
  const contextAnchors = tokens(selectedSummary).filter((word) => word.length >= 5);
  const candidate = new Set(tokens(articleTitle + " " + articleText));
  const titleMatches = titleAnchors.filter((word) => candidate.has(word));
  const contextMatches = contextAnchors.filter((word) => candidate.has(word));
  return titleMatches.length >= 2 || (titleMatches.some((word) => word.length >= 7) && contextMatches.length >= 1);
}

function hooksMatchSelectedIdea(hooks: Array<{ text: string }>, selectedTitle: string, selectedSummary: string): boolean {
  const stop = new Set([
    "bagaimana","mengapa","kenapa","apakah","benarkah","benar","cara","kerja","mode","tentang","dengan","untuk","dari","pada","yang","dan","atau","ini","itu","bisa","akan","dapat","lebih","dalam","sebuah","saat","ketika","selama","serta","agar","oleh","karena",
    "internet","teknologi","technology","science","sains","fakta","dunia","baru","utama","efektif","sistem","menggunakan","membuat","menjadi","adalah","kita"
  ]);
  const anchors = [...new Set((selectedTitle + " " + selectedSummary).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4 && !stop.has(word)))];
  return hooks.length === 3 && hooks.every((hook) => {
    const tokens = new Set(hook.text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^\p{L}\p{N}]+/u));
    return anchors.some((word) => tokens.has(word));
  });
}

async function readSource(urlValue: string, fallbackTitle: string, fallbackPublisher: string, publishedAt: string, diagnostics: string[], budget: FetchBudget): Promise<ResearchSource | null> {
  const url = safeUrl(urlValue);
  if (!url) { diagnostics.push("URL sumber tidak valid atau ditolak."); return null; }
  const host = publisherFromUrl(url, fallbackPublisher || "unknown");
  const readViaReader = async (reason: string): Promise<ResearchSource | null> => {
    if (["news.google.com", "www.bing.com", "bing.com"].includes(new URL(url).hostname.toLowerCase())) {
      diagnostics.push(host + ": link agregator tidak dihitung sebagai penerbit independen; redirect gagal (" + reason + ")");
      return null;
    }
    try {
      // Free, keyless Reader fallback for publishers that block direct Worker requests.
      const readerUrl = "https://r.jina.ai/" + url;
      const fetched = await fetchPublicUrl(readerUrl, {
        headers: { Accept: "text/plain, text/markdown;q=0.9, */*;q=0.5", "User-Agent": "ShareApaAjaResearch/1.0" },
        signal: AbortSignal.timeout(15000)
      }, budget);
      if (!fetched.response.ok) {
        await fetched.response.body?.cancel();
        diagnostics.push(host + ": Reader HTTP " + fetched.response.status + " (direct: " + reason + ")");
        return null;
      }
      const readerText = await readLimitedText(fetched.response, 1_200_000);
      const text = extractReaderArticle(readerText);
      if (text.length < 350) {
        diagnostics.push(host + ": Reader hanya mengekstrak " + text.length + " karakter (direct: " + reason + ")");
        return null;
      }
      const readerTitle = readerText.match(/^Title:\s*(.+)$/im)?.[1]?.trim() || fallbackTitle;
      diagnostics.push(host + ": berhasil dibaca via Reader (" + text.length + " karakter)");
      return { title: decodeHtml(readerTitle).slice(0, 300) || fallbackTitle, publisher: host, url, publishedAt, text };
    } catch (error) {
      diagnostics.push(host + ": Reader gagal (" + errorLabel(error) + "; direct: " + reason + ")");
      return null;
    }
  };
  try {
    const fetched = await fetchPublicUrl(url, { headers: { Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.7", "User-Agent": "Mozilla/5.0 (compatible; ShareApaAjaResearch/1.0)" }, signal: AbortSignal.timeout(9000) }, budget);
    const response = fetched.response;
    const finalUrl = safeUrl(fetched.url) || url;
    const finalHost = publisherFromUrl(finalUrl, host);
    if (!response.ok) { await response.body?.cancel(); return await readViaReader("HTTP " + response.status); }
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("xml")) {
      await response.body?.cancel();
      return await readViaReader("tipe konten " + (contentType || "tidak diketahui"));
    }
    const html = await readLimitedText(response, 4_000_000, true);
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || fallbackTitle;
    const text = extractArticle(html);
    if (text.length < 350) return await readViaReader("ekstraksi langsung hanya " + text.length + " karakter");
    diagnostics.push(finalHost + ": berhasil dibaca langsung (" + text.length + " karakter)");
    return { title: decodeHtml(title).slice(0, 300) || fallbackTitle, publisher: finalHost || host, url: finalUrl, publishedAt, text };
  } catch (error) {
    return await readViaReader(errorLabel(error));
  }
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if (!origin || fetchSite === "cross-site") return json({ error: "Permintaan harus berasal dari aplikasi Studio." }, 403);
  try { if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403); }
  catch { return json({ error: "Origin tidak valid." }, 403); }
  if (!env.AI) return json({ error: "Workers AI belum terhubung pada deployment Preview." }, 503);
  let body: any;
  try {
    const raw = await readLimitedText(request, 18_000);
    body = JSON.parse(raw);
  } catch (error) {
    if (error instanceof Error && error.message.includes("melewati batas ukuran")) return json({ error: "Data sumber terlalu besar." }, 413);
    return json({ error: "Format permintaan tidak valid." }, 400);
  }
  const idea = body?.idea || {};
  const sourceText = clean(body?.sourceText, 9000);
  const title = clean(idea.title, 300);
  if (!title) return json({ error: "Pilih ide terlebih dahulu." }, 400);
  const isTrendIdea = clean(idea.sourceType, 30) === "trend";
  const primaryUrl = (isTrendIdea
    ? [idea.articleUrl, idea.article_url, idea.url, idea.link, idea.source_article_url]
    : [idea.articleUrl, idea.article_url, idea.evidenceUrl, idea.source_url, idea.url, idea.link])
    .map((value) => safeUrl(clean(value, 1000))).find((value): value is string => Boolean(value)) || null;
  const contextUrl = safeUrl(clean(idea.contextUrl, 1000));
  // idea.sourceUrl is the TokConnect feed/page, not a selected publisher article.
  const sourceExcerpt = clean(idea.sourceExcerpt || idea.summary || body?.sourceExcerpt, 2400);
  const trendDescription = clean(idea.trendDescription || idea.description, 700);
  const sampleCaptions = Array.isArray(idea.sampleCaptions) ? idea.sampleCaptions.filter((value:any)=>typeof value==="string").slice(0,5).map((value:string)=>clean(value,240)) : [];
  const trendQuery = isTrendIdea ? buildSmartNewsQuery({ hashtag: clean(idea.hashtag,120), description: trendDescription, sampleCaptions, categoryLabel: clean(idea.categoryLabel,80) }) : "";
  const ideaContext = [trendQuery, trendDescription, ...sampleCaptions, title, sourceExcerpt, clean(idea.hook, 700), clean(idea.hashtag, 120), clean(idea.trendTopic, 160)].filter(Boolean).join(" ");
  const summary = sourceExcerpt.slice(0, 1800);
  const risk = researchRisk(clean(idea.category, 120), title, summary + " " + trendDescription);
  const coreSearchQuery = trendQuery || buildCoreSearchQuery(title, summary);
  // One-source policy: a readable primary article is sufficient for hook generation. Secondary discovery is used only when no primary URL is supplied.
  const fetchBudget: FetchBudget = { remaining: 24 };
  const searchDiagnostics: string[] = [];
  const searchItems: SearchCandidate[] = [];
  // Do not run a second-source search when the selected idea already has an article URL.
  if (!primaryUrl) {
    try {
      const query = coreSearchQuery || title;
      const searchUrl = "https://news.google.com/rss/search?q=" + encodeURIComponent(query + " when:7d") + "&hl=id&gl=ID&ceid=ID:id";
      const { response } = await fetchPublicUrl(searchUrl, {
        headers: { Accept: "application/rss+xml, application/xml;q=0.9,*/*;q=0.5", "User-Agent": "Mozilla/5.0 (compatible; ShareApaAjaResearch/1.0)" },
        signal: AbortSignal.timeout(4000)
      }, fetchBudget);
      if (!response.ok) { await response.body?.cancel(); searchDiagnostics.push("Google News HTTP " + response.status); }
      else {
        const xml = await readLimitedText(response, 400_000);
        if (XMLValidator.validate(xml) !== true) throw new Error("Malformed Google News RSS XML.");
        searchItems.push(...parseGoogleNews(xml).slice(0, 5));
        searchDiagnostics.push("Google News: " + searchItems.length + " kandidat");
      }
    } catch (error) { searchDiagnostics.push("Google News gagal: " + errorLabel(error)); }
  }

  const categoryFeeds = fallbackPublisherFeeds(clean(idea.category, 120));
  const feedItems: SearchCandidate[] = [];
  const primaryDomain = primaryUrl ? registrableDomain(publisherFromUrl(primaryUrl, "")) : "";
  if (!primaryUrl) {
  for (const feed of categoryFeeds) {
    if (primaryDomain && registrableDomain(publisherFromUrl(feed.url, feed.publisher)) === primaryDomain) continue;
    try {
      const { response } = await fetchPublicUrl(feed.url, {
        headers: { Accept: "application/rss+xml, application/atom+xml, application/xml;q=0.9,*/*;q=0.5", "User-Agent": "Mozilla/5.0 (compatible; ShareApaAjaResearch/1.0)" },
        signal: AbortSignal.timeout(4500)
      }, fetchBudget);
      if (!response.ok) { await response.body?.cancel(); searchDiagnostics.push(feed.publisher + " RSS HTTP " + response.status); continue; }
      const xml = await readLimitedText(response, 350_000);
      if (XMLValidator.validate(xml) !== true) throw new Error("Malformed publisher RSS/Atom XML.");
      const items = parsePublisherFeed(xml, feed.publisher);
      const matched = items.filter((item) => candidateMayBeRelated(item.title + " " + (item.summary || ""), ideaContext)).slice(0, 3);
      feedItems.push(...matched);
      searchDiagnostics.push(feed.publisher + " RSS: " + items.length + " item, " + matched.length + " kandidat");
      // One plausible additional publisher is enough; its article will be read and checked.
      if (matched.length > 0) break;
    } catch (error) { searchDiagnostics.push(feed.publisher + " RSS gagal: " + errorLabel(error)); }
  }
  }
  const candidates = [
    { url: primaryUrl, title, publisher: clean(idea.source, 200) || "Sumber berita pilihan", publishedAt: clean(idea.publishedAt, 100) },
    ...(idea.sourceType === "api" ? [] : [{ url: contextUrl, title: clean(idea.title, 300), publisher: clean(idea.contextSource, 200) || "Sumber kontekstual", publishedAt: "" }]),
    ...feedItems.slice(0, 3),
    ...searchItems.slice(0, 4).map((item) => ({ url: item.url, title: item.title, publisher: item.publisher, publishedAt: item.publishedAt })),
    ...feedItems.slice(3, 6),
  ].filter((item): item is { url: string; title: string; publisher: string; publishedAt: string } => typeof item.url === "string" && item.url.length > 0);
  // Google News RSS links often share news.google.com before redirecting.
  // Deduplicate by full URL first; identify distinct publishers only after redirects.
  const seenUrls = new Set<string>();
  const unique = candidates.filter((item) => {
    const key = item.url.split("#")[0];
    if (seenUrls.has(key)) return false;
    seenUrls.add(key);
    return true;
  }).slice(0, 8);
  const readDiagnostics: string[] = [];
  const readCandidates: ResearchSource[] = [];
  const seenPublishers = new Set<string>();
  for (const item of unique) {
    const result = await readSource(item.url, item.title, item.publisher, item.publishedAt, readDiagnostics, fetchBudget);
    if (!result) continue;
    if (!sourceMatchesSelectedIdea(title, sourceExcerpt, result.title, result.text)) {
      readDiagnostics.push("Sumber dilewati: isi artikel tidak cukup cocok dengan ide terpilih.");
      continue;
    }
    const publisher = registrableDomain(publisherFromUrl(result.url, result.publisher));
    if (seenPublishers.has(publisher)) continue;
    seenPublishers.add(publisher);
    readCandidates.push(result);
    // One fully readable publisher is sufficient. Do not block hooks on a second publisher.
    if (readCandidates.length >= 1) break;
  }
  const sources = readCandidates;
  const source = {
    title,
    summary: clean(idea.summary, 5000),
    hook: clean(idea.hook, 1000),
    sourceType: clean(idea.sourceType, 30),
    category: clean(idea.category, 120),
    publisher: clean(idea.source, 300),
    publishedAt: clean(idea.publishedAt, 100),
    sourceUrl: primaryUrl,
    hashtag: clean(idea.hashtag, 120),
    trendScore: Number.isFinite(Number(idea.score)) ? Number(idea.score) : null,
    trendPeriod: clean(idea.trendPeriod, 100),
    trendEvidence: clean(idea.reason, 1000),
    trendDescription,
    sampleCaptions,
    trendLevel: clean(idea.trendLevel, 80),
    trendViews: Number.isFinite(Number(idea.views)) ? Number(idea.views) : null,
    trendPosts: Number.isFinite(Number(idea.posts)) ? Number(idea.posts) : null,
    trendRank: Number.isFinite(Number(idea.rank)) ? Number(idea.rank) : null,
  };
  const trendMetadataOnly = isTrendIdea && !risk.highRisk && sources.length === 0;
  const researchPack = sources.map(({ title, publisher, url, publishedAt, text }) => ({ title, publisher, url, publishedAt, text }));
  if (trendMetadataOnly) researchPack.push({ title: "Metadata tren TikTok Indonesia", publisher: "TokConnect", url: safeUrl(clean(idea.evidenceUrl,1000)) || "https://tokconnect.com/trends/indonesia/", publishedAt: clean(idea.checkedAt,100), text: [clean(idea.hashtag,120), clean(idea.reason,500), trendDescription, ...sampleCaptions].filter(Boolean).join(" · ").slice(0,1600) });
  const researchMode = sources.length > 1 ? "cross_checked" : sources.length === 1 ? "single_source" : trendMetadataOnly ? "trend_metadata_only" : "no_readable_sources";
  const evidenceInstruction = sources.length === 0
    ? trendMetadataOnly
      ? "Tidak ada artikel berita pendukung, tetapi ide tren ringan ini tetap layak dianalisis berdasarkan metadata TokConnect yang disediakan. Gunakan hashtag, peringkat, jumlah unggahan, tayangan, deskripsi, dan caption sampel hanya sebagai sinyal tren/konteks. Jangan mengubah metadata tren menjadi klaim fakta tentang isi video, penyebab tren, dampak sosial, atau kebenaran klaim pengguna. Nyatakan bila konteks video belum terverifikasi."
      : "Tidak ada artikel yang berhasil dibaca. Jangan membuat kutipan, sumber, atau fakta seolah-olah sudah diverifikasi. Susun hook sebatas informasi yang tersedia pada ide dan konteks pengguna, serta tandai keterbatasan sumber."
    : sources.length === 1
      ? "Gunakan sumber yang berhasil dibaca sebagai konteks. Jangan mengklaim verifikasi silang atau menyebut fakta sebagai terkonfirmasi lintas penerbit."
      : "Gunakan sumber-sumber yang berhasil dibaca sebagai konteks. Jika terdapat perbedaan, jangan memilih klaim tanpa dasar.";
  const crossCheckInstruction = sources.length === 0
    ? trendMetadataOnly
      ? "Tidak ada artikel berita pendukung yang terbaca. Metadata TokConnect adalah sumber sinyal popularitas tren, bukan verifikasi independen atas klaim substantif. Jangan mengarang verifikasi silang."
      : "Tidak ada sumber artikel yang dapat dibandingkan. Jangan mengarang hasil verifikasi."
    : sources.length === 1
      ? risk.highRisk
        ? "Topik ini sensitif. Satu sumber yang terbaca boleh digunakan, tetapi atribusikan klaim ke sumber tersebut, nyatakan batasan, dan jangan memberi saran medis atau tindakan berisiko. Jangan mengklaim verifikasi silang."
        : "Satu sumber utama yang valid cukup; jangan menyebut ketiadaan pembanding sebagai kekurangan atau warning."
      : "Bandingkan sumber yang berhasil dibaca jika relevan. Jika sumber berbeda, nyatakan perbedaannya.";
  const prompt = `Bertindaklah sebagai Creative Producer & Idea Research Strategist untuk penemuan ide konten edukasi dan motivasi pendek untuk audiens Indonesia.
TUGAS FASE 1 — PENCARI IDE: meneliti dan memverifikasi ide sesuai kategori terpilih, lalu menghasilkan Raw Seed internal dan tepat tiga saran hook edukatif untuk dipilih pengguna sebelum masuk ke Penulis Narasi Fase 2. Anda BUKAN penulis naskah.

IDE / METADATA:
${JSON.stringify(source)}
KUNCI TOPIK WAJIB:
- Judul ide terpilih adalah identitas topik yang tidak boleh diganti atau digeser.
- Semua hook, core angle, open loop, dan raw seed WAJIB membahas topik yang sama dengan judul dan ringkasan ide terpilih.
- Artikel riset hanya boleh menjadi bukti pendukung jika benar-benar relevan. Abaikan artikel yang membahas konsep lain walaupun memiliki satu kata umum yang sama.
- DILARANG meminjam topik, temuan, istilah, atau klaim dari artikel yang tidak relevan. Jika sumber tidak relevan, gunakan hanya konteks ide terpilih dan nyatakan keterbatasan sumber.
MATERI TAMBAHAN PENGGUNA (opsional, bukan pengganti riset):
${[sourceText, sourceExcerpt].filter(Boolean).join("\n\n") || "Tidak ada. Riset mandiri tetap wajib."}
HASIL RISET WEB — artikel yang berhasil dibaca:
${JSON.stringify(researchPack)}

ATURAN RISET DAN FAKTA:
- Gunakan isi artikel yang benar-benar berhasil dibaca di atas. Jangan mengaku membaca sumber yang tidak ada di paket riset.
- ${crossCheckInstruction}
- ${risk.highRisk ? "Topik ini sensitif/berisiko tinggi: tetap batasi klaim pada isi sumber yang benar-benar terbaca, atribusikan klaim, nyatakan ketidakpastian, dan jangan memberi saran medis atau tindakan berisiko. Sumber kedua tidak wajib untuk membuat hook." : "Satu sumber utama yang valid cukup; jangan mencari atau meminta sumber pembanding sebagai syarat hook."}
- Metadata Google News bukan bukti isi artikel; isi artikel yang berhasil diekstrak adalah bahan pemeriksaan.
- Bedakan fakta terkonfirmasi lintas sumber, klaim narasumber, fakta yang hanya muncul di satu sumber, interpretasi, prediksi, dan hal yang belum diketahui.
- Pertahankan tanggal, angka, nama, kronologi, dan kutipan hanya jika tersedia dalam isi sumber. Jangan mengarang.
- Materi tambahan pengguna boleh membantu menemukan konteks, tetapi jangan otomatis dianggap benar tanpa dukungan sumber.
- Jika tren TikTok, perlakukan data tren hanya sebagai sinyal minat, bukan bukti fakta berita.
- Jika bukti masih bertentangan atau tipis, tuliskan keterbatasan secara eksplisit pada warnings dan jangan membuat konflik palsu.

PRINSIP IDE (PERTAHANKAN FORMAT PROMPT PENGGUNA):
1. So What: dampak nyata bagi dompet, waktu, keamanan, pendidikan, kesehatan, pekerjaan, lingkungan, atau keseharian audiens Indonesia. Jangan memaksakan dampak.
2. Emosi dominan: pilih emosi paling jujur dan tepat tiga kata sifat gaya bahasa.
3. Kontras & konflik: cari gap yang benar-benar didukung bukti; jika tidak ada konflik, nyatakan tidak ada konflik kuat.
4. Tentukan nilai informasi/pengetahuan yang bisa dibawa ide ini dan satu pertanyaan inti yang layak ditelusuri Fase 2.

BATAS KERAS FASE 1 — DILARANG MENULIS:
- Dilarang membuat naskah, narasi, cerita, dialog, voice-over, paragraf pembuka/penutup, atau kalimat transisi video.
- Dilarang mengembangkan peta konflik menjadi urutan adegan atau lima babak naskah.
- Hook hanya boleh berupa tepat tiga kalimat pembuka alternatif, masing-masing satu kalimat. Ketiganya wajib bertema edukasi, memancing rasa ingin tahu untuk memahami fakta/konsep, berbeda pendekatan satu sama lain, dan tidak boleh menjadi clickbait atau klaim yang melampaui bukti.
- Core Angle hanya 1–2 kalimat analitis, bukan sinopsis cerita atau narasi.
- Peta konflik setiap poin maksimal satu kalimat faktual/analitis.
- Jangan menulis materi yang menjadi tanggung jawab Penulis Narasi Fase 2.

FORMAT OUTPUT JSON VALID SAJA:
{
 "rawSeed":{"coreFact":"satu fakta inti yang didukung sumber","educationalAngle":"satu sudut pandang edukasi","motivationalAngle":"satu sudut pandang motivasi yang tidak menggurui","evidence":[{"publisher":"penerbit","url":"URL","claim":"fakta yang didukung"}]},
 "workingTitle":"maksimal 7 kata",
 "coreAngle":"1-2 kalimat analitis tentang sudut pandang dan relevansi audiens",
 "personalImpact":{"directImpact":"dampak atau alasan belum terbukti","mostAffected":"kelompok terdampak atau belum diketahui","relevance":"Tinggi | Sedang | Rendah","evidenceBasis":"dasar bukti"},
 "emotion":{"primary":"satu emosi dominan","supporting":["maksimal dua"],"styleWords":["tepat tiga kata sifat"],"reason":"alasan singkat"},
 "conflictMap":{"incitingIncident":"satu kalimat","expectation":"satu kalimat","development":"satu kalimat","gap":"satu kalimat","payoff":"nilai pemahaman yang mungkin dicapai, bukan akhir cerita"},
 "openLoop":"satu pertanyaan riset utama, bukan kalimat narasi",
 "hooks":[{"type":"Fakta edukatif yang memancing rasa ingin tahu","text":"satu kalimat edukatif"},{"type":"Pertanyaan sebab-akibat","text":"satu kalimat edukatif"},{"type":"Kontras atau miskonsepsi yang teruji","text":"satu kalimat edukatif"}],
 "bestHookIndex":0,
 "audienceValue":"nilai informasi/pengetahuan",
 "practicalValue":{"steps":[],"classification":"Rekomendasi resmi | Analisis praktis | Tidak ada tindakan khusus","note":"dasar dan batasan"},
 "handoff":{"factsToPreserve":["fakta inti"],"claimsToAvoid":["klaim yang tidak didukung"],"conflictToDevelop":"bahan konflik untuk ditelaah Fase 2","emotionalDirection":"arah emosi dan gaya bahasa","openLoopToPay":"pertanyaan yang harus dijawab Fase 2 dari bukti","payoff":"hasil pemahaman yang diharapkan","verifyBeforeScript":["hal yang masih perlu diperiksa"]},
 "research":{"status":"sufficient","sources":[{"title":"judul artikel","publisher":"penerbit","url":"URL","publishedAt":"tanggal atau tidak tersedia","evidenceLevel":"Fakta utama | Konteks | Klaim"}],"crossCheckSummary":"ringkasan perbandingan sumber"},
 "warnings":["keterbatasan yang masih ada"]
}
Pilih bestHookIndex 0–2. Gunakan hanya sumber yang benar-benar diberikan. Jangan mengulang fakta yang sama pada semua bagian. Raw Seed merupakan konteks pendukung internal untuk Fase 2, bukan narasi atau naskah. Isi bagian yang memang didukung oleh informasi tersedia; bila tidak ada dasar, gunakan string kosong dan evidence kosong. Jangan membuat sumber atau kutipan palsu. ${evidenceInstruction} Ketiga hook harus bisa dipahami langsung, tetap edukatif, dan masing-masing menawarkan sudut pembuka berbeda. Catatan riset lainnya hanya disimpan sebagai konteks internal dan tidak ditampilkan sebagai Creative Brief kepada pengguna.`;
  try {
    const result = await env.AI.run(MODEL, {
      chat_template_kwargs: { enable_thinking: false },
      messages: [
        { role: "system", content: "Anda adalah peneliti editorial dan analis ide yang teliti. Anda tidak menulis naskah. Keluarkan JSON valid saja." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      max_tokens: 3000,
      temperature: 0.2,
      top_p: 0.8,
    });
    const raw = extractJson(result);
    const verifiedEvidenceSources = new Map(sources.map((item) => [item.url, item]));
    const normalizeQuote = (value: string) => value.toLocaleLowerCase("id-ID").normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim();
    const verifiedEvidence = Array.isArray(raw.rawSeed?.evidence)
      ? raw.rawSeed.evidence.slice(0, 8).map((item: any) => {
          const url = safeUrl(asString(item?.url, 1000));
          const verifiedSource = verifiedEvidenceSources.get(url);
          const claim = asString(item?.claim, 700).replace(/^[\"“”'‘’]+|[\"“”'‘’]+$/g, "").trim();
          const normalizedClaim = normalizeQuote(claim);
          const normalizedSource = verifiedSource ? normalizeQuote(verifiedSource.text) : "";
          return verifiedSource && normalizedClaim.length >= 30 && normalizedSource.includes(normalizedClaim)
            ? { publisher: verifiedSource.publisher, url: verifiedSource.url, claim }
            : null;
        }).filter((item: any) => item)
          .filter((item: any, index: number, all: any[]) => all.findIndex((candidate) => candidate.url === item.url) === index)
      : [];
    const metadataEvidence = trendMetadataOnly && safeUrl(clean(idea.evidenceUrl,1000)) ? [{ publisher: "TokConnect · metadata tren TikTok Indonesia", url: safeUrl(clean(idea.evidenceUrl,1000)), claim: [clean(idea.hashtag,120), Number.isFinite(Number(idea.rank)) ? "peringkat " + Number(idea.rank) : "", Number.isFinite(Number(idea.posts)) ? Number(idea.posts).toLocaleString("id-ID") + " unggahan" : "", Number.isFinite(Number(idea.views)) ? Number(idea.views).toLocaleString("id-ID") + " tayangan" : "", clean(idea.trendPeriod,80)].filter(Boolean).join(" · ") }] : [];
    const rawSeedEvidence = [...metadataEvidence, ...verifiedEvidence].slice(0,5);
    const generatedHooks = Array.isArray(raw.hooks)
      ? raw.hooks.slice(0, 3).map((hook: any) => ({ type: asString(hook?.type, 100), text: asString(hook?.text, 500) }))
      : [];
    if (!hooksMatchSelectedIdea(generatedHooks, title, sourceExcerpt)) {
      throw new Error("Tiga hook yang dihasilkan tidak cocok dengan ide terpilih. Silakan ulangi riset agar topik tidak bergeser.");
    }
    const brief = {
      rawSeed: {
        coreFact: asString(raw.rawSeed?.coreFact, 1000),
        educationalAngle: asString(raw.rawSeed?.educationalAngle, 1000),
        motivationalAngle: asString(raw.rawSeed?.motivationalAngle, 1000),
        evidence: rawSeedEvidence,
      },
      workingTitle: asString(raw.workingTitle, 200) || title,
      coreAngle: asString(raw.coreAngle, 1000),
      personalImpact: {
        directImpact: asString(raw.personalImpact?.directImpact),
        mostAffected: asString(raw.personalImpact?.mostAffected, 500),
        relevance: ["Tinggi","Sedang","Rendah"].includes(raw.personalImpact?.relevance) ? raw.personalImpact.relevance : "Rendah",
        evidenceBasis: asString(raw.personalImpact?.evidenceBasis),
      },
      emotion: {
        primary: asString(raw.emotion?.primary, 100),
        supporting: asStringArray(raw.emotion?.supporting, 2),
        styleWords: asStringArray(raw.emotion?.styleWords, 3).slice(0, 3),
        reason: asString(raw.emotion?.reason),
      },
      conflictMap: {
        incitingIncident: asString(raw.conflictMap?.incitingIncident),
        expectation: asString(raw.conflictMap?.expectation),
        development: asString(raw.conflictMap?.development),
        gap: asString(raw.conflictMap?.gap),
        payoff: asString(raw.conflictMap?.payoff),
      },
      openLoop: asString(raw.openLoop),
      hooks: generatedHooks,
      bestHookIndex: Number.isInteger(raw.bestHookIndex) && raw.bestHookIndex >= 0 && raw.bestHookIndex <= 2 ? raw.bestHookIndex : 0,
      audienceValue: asString(raw.audienceValue),
      practicalValue: {
        steps: asStringArray(raw.practicalValue?.steps, 5),
        classification: asString(raw.practicalValue?.classification,100),
        note: asString(raw.practicalValue?.note),
      },
      handoff: {
        factsToPreserve: asStringArray(raw.handoff?.factsToPreserve, 8),
        claimsToAvoid: asStringArray(raw.handoff?.claimsToAvoid, 8),
        conflictToDevelop: asString(raw.handoff?.conflictToDevelop),
        emotionalDirection: asString(raw.handoff?.emotionalDirection),
        openLoopToPay: asString(raw.handoff?.openLoopToPay),
        payoff: asString(raw.handoff?.payoff),
        verifyBeforeScript: asStringArray(raw.handoff?.verifyBeforeScript, 8),
      },
      research: {
        status: researchMode,
        crossCheckSummary: trendMetadataOnly
          ? "Tidak ada berita pendukung yang terbaca. Metadata TokConnect dipakai hanya sebagai bukti sinyal tren (hashtag, peringkat, unggahan, tayangan), bukan verifikasi fakta substantif."
          : sources.length === 1
            ? risk.highRisk
              ? "Satu sumber utama berhasil dibaca untuk topik sensitif; klaim dibatasi pada isi sumber tersebut dan tidak diverifikasi silang."
              : "Satu sumber utama yang valid cukup; klaim dibatasi pada isi sumber tersebut."
            : asString(raw.research?.crossCheckSummary),
        sources: [...sources.map((item) => ({ title: item.title, publisher: item.publisher, url: item.url, publishedAt: item.publishedAt, excerpt: item.text.slice(0, 350) })), ...(trendMetadataOnly ? [{ title: "Metadata tren TikTok Indonesia", publisher: "TokConnect", url: safeUrl(clean(idea.evidenceUrl,1000)) || "https://tokconnect.com/trends/indonesia/", publishedAt: clean(idea.checkedAt,100), excerpt: [clean(idea.hashtag,120), clean(idea.reason,220), trendDescription].filter(Boolean).join(" · ").slice(0,350) }] : [])],
      },
      warnings: [...asStringArray(raw.warnings, 6).filter((warning) => !/pembanding|sumber kedua|sumber independen|verifikasi silang/i.test(warning)), ...(trendMetadataOnly ? ["Artikel berita pendukung tidak tersedia; ide tetap lolos berdasarkan metadata tren TokConnect. Konteks isi video dan klaim substantif belum terverifikasi."] : []), ...(sources.length === 1 && risk.highRisk ? ["Topik sensitif: hanya satu sumber utama yang dibaca; klaim dibatasi pada sumber tersebut dan tidak diverifikasi silang."] : [])],
    };
    // Do not reject the complete brief because optional research fields or hook metadata are incomplete.
    // The frontend receives the generated hook array and renders the available choices.
    return json({ brief, model: MODEL });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Analisis ide gagal." }, 502);
  }
  } catch (error) {
    return json({ error: "Idea Engine gagal sebelum proses analisis selesai: " + errorLabel(error) }, 500);
  }
};
