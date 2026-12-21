# Idea Discovery — Daily Source & Curation Rules

## Product contract
- Target output: exactly five idea slots per selected category: three TikTok Creative Center trends (60%) and two recent-news ideas (40%).
- A slot is counted as a publishable idea only when it has a real source and required metadata. Unfilled slots are shown as pending; they must never be disguised as ideas.
- The UI may therefore show fewer than five publishable ideas while the editorial dataset or RSS feed is incomplete. This is intentional data integrity, not a claim that the category has no trends.
- The fire emoji (🔥) is reserved for a trend manually verified against current TikTok Creative Center evidence.
- Every published card must show its source, source link, and check/publication date when available.
- Never invent trend volume, growth, ranking, or virality.

## TikTok Creative Center (60%)
TikTok trend discovery is manual in this iteration because no supported public Creative Center trend API has been configured.

The editorial source of truth is `src/data/curatedTrends.ts`. Each category supports up to three entries with:
- `id`, `title`, `hook`, `summary`, `format`, and `reason`
- `source` and `sourceUrl`: the exact Creative Center page/hashtag/topic URL checked
- `checkedAt`: date the curator checked the source (ISO date recommended)
- `viralVerified`: false unless current evidence supports a viral/trending claim
- `evidenceUrl`: required whenever `viralVerified` is true; link to the exact evidence

Curator workflow:
1. Open TikTok Creative Center and select the intended region/category.
2. Confirm the trend is currently relevant; do not rely on old screenshots or memory.
3. Write a content angle rather than copying a creator's script.
4. Record the exact source URL and check date.
5. Set `viralVerified: true` only when the evidence link supports it. Otherwise keep it false.
6. Submit the dataset change through a reviewed Git branch/PR.

Creative Center: https://ads.tiktok.com/business/creativecenter/

No trends are prefilled in the initial dataset. This prevents generated editorial prompts from being misrepresented as verified TikTok trend data.

## Trusted news (40%)
The Pages Function at `/api/idea-news?category=<slug>` retrieves up to two current items from an ANTARA RSS feed selected for the category. The UI displays the article source, publication date, and original article link.
Feed responses are cached for up to 15 minutes. Refresh requests the feed again after cache expiry.
Unsupported category slugs return HTTP 400 rather than silently receiving unrelated general-news items.

ANTARA RSS directory: https://www.antaranews.com/rss

## Refresh cadence and limitations
- News is fetched on demand when the user searches or presses Refresh; this is not a scheduled midnight job.
- TikTok trend curation is manual and must be refreshed by a curator. There is no automated daily TikTok curation job in this iteration.
- If either source is incomplete, the UI shows the available sourced ideas and marks remaining slots as pending. It does not fabricate a fifth card.
- This iteration does not use paid data providers, credentials, a database, or production secrets.
