# Idea Discovery — Daily Source & Curation Rules

## Product contract
- Target output: five slots per category: three TikTok Creative Center trend ideas (60%) and two recent-news ideas (40%).
- A trend slot is publishable only when it has a real source and required metadata. Unfilled slots are shown as pending, never disguised as ideas.
- A category may show fewer than five publishable ideas while the editorial dataset or RSS feed is incomplete.
- The fire emoji (🔥) is reserved for a trend manually verified for the intended market and current time window. The exact supporting evidence URL is required.
- Every card must show its source, source link, and check/publication date when available.
- Never invent trend volume, growth, ranking, or virality.

## TikTok Creative Center (60%)
TikTok trend discovery is manually curated because no supported public Creative Center trend API has been configured.

The editorial source of truth is `src/data/curatedTrends.ts`. Each category supports up to three entries with:
- `id`, `title`, `hook`, `summary`, `format`, and `reason`
- `source` and `sourceUrl`: exact Creative Center page checked
- `checkedAt`: date the curator checked the source (ISO date recommended)
- `viralVerified`: false unless the current evidence supports the claim for the intended market/time window
- `evidenceUrl`: required whenever `viralVerified` is true

### Initial seed review — 22 December 2026
A public snapshot of the official Creative Center Trending Hashtags page exposed three current entries:
- `#silverpalace` — Games; 100.7K posts and 54.3M views in the captured page.
- `#punchthemonkey` — News & Entertainment; 15K posts and 89.1M views.
- `#punch` — News & Entertainment; 16.7K posts and 125M views.

These are global/current page observations only. The accessible snapshot did not expose a selected Indonesia market or a clear time-window selector. Therefore the three ideas are recorded as source-backed observations, but `viralVerified` remains false and no 🔥 badge is shown. The gaming item is placed under Gaming; the two entertainment items are placed under Budaya as internet-culture analysis angles. These mappings are editorial suggestions, not claims about Indonesian category rankings.

All other categories remain empty until an editor checks Creative Center with the intended market and time window. Do not fill the slots with evergreen guesses or secondary-source claims and call them Creative Center trends.

### Curator workflow
1. Open TikTok Creative Center and select Indonesia and the relevant industry/category.
2. Check the intended time window (prefer 7 days for emerging trends; compare 30 days for context).
3. Open hashtag analytics and inspect its trendline, related videos, and regional popularity.
4. Write a content angle rather than copying a creator's script.
5. Record the exact source URL, market, time window, and check date.
6. Set `viralVerified: true` only when the evidence supports the claim for Indonesia and the selected period. Add the exact evidence URL.
7. Submit the dataset change through a reviewed Git branch/PR.

Creative Center: https://ads.tiktok.com/creative/creativeCenter/trends/hashtag/

## Trusted news (40%)
The Pages Function at `/api/idea-news?category=<slug>` retrieves up to two current items from an ANTARA RSS feed selected for the category. The UI displays the article source, publication date, and original article link.
Feed responses are cached for up to 15 minutes. Unsupported category slugs return HTTP 400 rather than silently receiving unrelated general-news items.

ANTARA RSS directory: https://www.antaranews.com/rss

## Refresh cadence and limitations
- News is fetched on demand when the user searches or presses Refresh; this is not a scheduled midnight job.
- TikTok trend curation is manual and must be refreshed by a curator. There is no automated daily TikTok curation job in this iteration.
- If either source is incomplete, the UI shows the available sourced ideas and marks remaining slots as pending. It does not fabricate a fifth card.
- This iteration does not use paid data providers, credentials, or a database.
