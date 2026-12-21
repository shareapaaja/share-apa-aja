const FEEDS: Record<string, string> = {
  finansial: "https://www.antaranews.com/rss/ekonomi-finansial.xml",
  olahraga: "https://www.antaranews.com/rss/sepakbola.xml",
  teknologi: "https://megapolitan.antaranews.com/rss/iptek.xml",
  sains: "https://megapolitan.antaranews.com/rss/iptek.xml",
  alam: "https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml",
  travel: "https://megapolitan.antaranews.com/rss/wisata.xml",
  gaming: "https://www.antaranews.com/rss/hiburan.xml",
  budaya: "https://www.antaranews.com/rss/hiburan.xml",
  kuliner: "https://www.antaranews.com/rss/terkini.xml",
  edukasi: "https://www.antaranews.com/rss/terkini.xml",
  sejarah: "https://www.antaranews.com/rss/terkini.xml",
  hewan: "https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml",
  kesehatan: "https://www.antaranews.com/rss/terkini.xml",
  misteri: "https://www.antaranews.com/rss/terkini.xml",
};

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
}

function tag(item: string, name: string): string {
  const match = item.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? decode(match[1]) : "";
}

export async function onRequestGet({ request }: { request: Request }): Promise<Response> {
  const url = new URL(request.url);
  const category = (url.searchParams.get("category") || "edukasi").toLowerCase();
  const feed = FEEDS[category];
  if (!feed) {
    return Response.json({ category, error: "Unsupported category", news: [] }, {
      status: 400,
      headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" },
    });
  }
  try {
    const response = await fetch(feed, {
      headers: { "Accept": "application/rss+xml, application/xml, text/xml" },
    } as RequestInit);
    if (!response.ok) throw new Error("RSS upstream returned " + response.status);
    const xml = await response.text();
    const items = [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].slice(0, 30);
    const news = items.map(([_, raw]) => ({
      title: tag(raw, "title"),
      summary: tag(raw, "description").slice(0, 320),
      url: tag(raw, "link"),
      publishedAt: tag(raw, "pubDate"),
      source: "ANTARA News",
      sourceUrl: feed,
    })).filter((item) => item.title && /^https:\/\//i.test(item.url)).slice(0, 2);
    return Response.json({ category, source: "ANTARA News RSS", fetchedAt: new Date().toISOString(), news }, {
      headers: { "Cache-Control": "public, max-age=900", "Access-Control-Allow-Origin": "*" },
    });
  } catch (error) {
    return Response.json({
      category, source: "ANTARA News RSS", fetchedAt: new Date().toISOString(),
      news: [], error: error instanceof Error ? error.message : "RSS unavailable",
    }, { status: 502, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" } });
  }
}
