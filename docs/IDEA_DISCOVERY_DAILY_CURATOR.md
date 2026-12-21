# Idea Discovery — Daily Source & Curation Rules

## Output contract
- Exactly five cards for each selected category.
- Target mix: three TikTok Creative Center candidates (60%) and two recent-news ideas (40%).
- The fire emoji (🔥) is reserved for a TikTok topic manually checked against current Creative Center evidence. A candidate is not viral merely because it is suggested by the product.
- Each card must show its source, a source link, and publication/check date when available.
- Never invent trend volume, growth, ranking, or virality.

## TikTok Creative Center (60%)
TikTok trend discovery is manual in this first iteration because the public Creative Center is browsable but no supported public trend API has been configured.
For each category, a curator checks the relevant Creative Center region/category, selects three timely topic angles, records the exact Creative Center page or hashtag link, and records the checked date. Only mark `viralVerified: true` when the current Creative Center evidence supports the viral/trending label. Otherwise leave the fire emoji off.
Creative Center: https://ads.tiktok.com/business/creativecenter/

## Trusted news (40%)
The Pages Function at `/api/idea-news?category=<slug>` retrieves two current items from an ANTARA RSS feed selected for the category. The UI displays the article source and publication date and links to the original story. Feed responses are cached for up to 15 minutes; users can refresh to request current feed data.
ANTARA RSS directory: https://www.antaranews.com/rss

## Refresh cadence and limitations
- News is fetched on demand when the user searches or presses Refresh; it is not a scheduled midnight job.
- TikTok trend curation is manual and must be refreshed by a curator. This avoids scraping or falsely claiming live trend data.
- If the RSS feed is unavailable or does not return two valid articles, the UI shows an error rather than fabricating a fifth card.
- This iteration does not use paid data providers, credentials, a database, or production secrets.
