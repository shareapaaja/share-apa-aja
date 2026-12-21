# Idea Discovery — TikTok Trend Discovery & Scoring

## Product contract
- Each category can return up to five ideas. The result count is based on available evidence; five is a maximum, not a quota.
- Every displayed idea must be tied to a TikTok trend record for the selected market and have an internal trend score of at least 60/100.
- Ideas below 60/100 are excluded. The UI must explain when no matching trend qualifies; it must not fill the result with generic or fabricated ideas.
- A trend score is a ranking signal for trend strength and recency. It is not a probability of virality, reach, or success.
- Every card exposes the hashtag, trend score, TikTok post/view counts, ranking, trend period, source snapshot date, and links to the trend report/data.
- A 🔥 marker is reserved for strong trend signals with a score of at least 80/100. It is not a guarantee of virality.

## Current trend data source
The Pages Function `/api/idea-trends?category=<slug>` fetches the public Indonesia dataset:
- Report page: https://tokconnect.com/trends/indonesia/
- Data JSON: https://tokconnect.com/data/trends-markets/ID.json

TokConnect states that its market ranking is sourced from TikTok's trending-hashtag list and TikTok counts. It is a third-party data provider, not an official TikTok API. The function validates the market code (`ID`) and required data arrays before using the response.

The source provides separate 7-day and 30-day hashtag snapshots, including post counts, view counts, rank, and daily trend curves. The API merges these datasets by hashtag, preferring the 7-day record when the same hashtag exists in both.

## Trend score (0–100)
The API calculates a transparent internal score:
- Views/reach: 40 points, logarithmic scale.
- Number of posts: 20 points, logarithmic scale.
- Latest daily momentum index: 20 points.
- Ranking within the source's top 50: 10 points.
- Snapshot freshness: 10 points (full credit through 7 days; reduced through 30 days).

Only ideas with score >= 60 are returned, up to five per category. A score is not an official TikTok metric and does not predict views or virality.

## Category mapping and editorial quality
The API maps known trend hashtags to a category-specific creative angle. The angle must not claim that a hashtag means something beyond what the source or a second reference can support. Broad or ambiguous hashtags must be researched before publication. Some ideas include an additional official TikTok Newsroom reference for context; this is supplementary context, not a replacement for the live trend evidence.

The current mappings cover all 14 selectable categories where matching trend records are present in the source snapshot. A category can legitimately return zero ideas if no mapped hashtag is present or no candidate meets the 60-point threshold. Do not force a result with unrelated hashtags.

## Refresh and freshness
- The browser requests the trend endpoint when the user clicks Search or Refresh.
- The endpoint uses a five-minute response cache to reduce repeated upstream calls.
- The UI shows the fetch time and the upstream snapshot dates.
- This is automatic retrieval on demand, but not guaranteed real-time TikTok data. The upstream provider controls how often its TikTok dataset is refreshed; its page describes weekly hashtag windows and displays its own retrieval date. Never label the source data itself as live/second-by-second.
- No scheduled midnight job is configured.

## Additional sources and safety
- TikTok Newsroom context is attached where relevant (e.g. year-end trends and TikTok Food Fest).
- ANTARA RSS remains available from the earlier prototype endpoint but is no longer treated as an idea result by the new trend-scored UI. A news article alone cannot qualify an idea; the TikTok trend gate is mandatory.
- No paid trend provider, API key, database, or scheduled service is used in this iteration.
- If the trend provider fails or returns an unexpected payload, the API returns an error and the UI shows no fabricated fallback ideas.

## Verification status for this iteration
- Source code and documentation changes are committed on `feat/trend-scored-idea-discovery`.
- TypeScript/build checks and browser interaction tests have not been run in this iteration.
- GitHub Actions were not triggered because the repository owner's Actions quota is exhausted.
- No PR was opened, no Cloudflare Pages deployment was made, and no production/main branch was changed.
