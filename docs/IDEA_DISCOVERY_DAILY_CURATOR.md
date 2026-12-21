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

The mapping registry has category-specific hashtag patterns for all 14 selectable categories, so every category can return ideas when matching trends appear in the upstream 7-day or 30-day dataset. Education results are additionally filtered by the selected education subcategory; current mapped school/learning trends are assigned to everyday facts and general psychology angles. This does not mean all 14 categories have qualifying trends in every snapshot. In the dataset retrieved 20 December 2026 (trend window through 18 December), matching records cover 11 categories: Education, Technology, History, Finance, Gaming, Sports, Culture, Health, Food, Travel, and Mystery. Science, Nature & Environment, and Animals have no sufficiently clear matching hashtag in that snapshot. Those categories correctly return zero rather than borrowing unrelated trends. Their category-specific mappings are ready for future matching hashtags. The ambiguous #punch trend is intentionally not classified as an animal trend without confirming its actual content. Do not force a result with unrelated hashtags.

## Refresh and freshness
- The browser requests the trend endpoint when the user clicks Search or Refresh.
- The endpoint uses a five-minute response cache to reduce repeated upstream calls. The source page says its Indonesia trend table is rebuilt daily, while its ranking is based on TikTok hashtag windows (7-day and 30-day); it is not second-by-second live data.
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

## Live-source spot checks (snapshot 20 December 2026)
The following sample scores were independently recalculated from the source JSON using the documented formula and rounded to the API's integer score:
- #mlbbdori (Gaming): 94/100
- #raport (Education): 86/100
- #creatorsightsinsightview (Technology): 74/100
- #libursekolah (Travel): 80/100
- #oralcare (Health): 65/100
- #copadelrey (Sports): 80/100
- #g20 (Finance): 74/100
- #classmeeting (Education): 89/100
- #selamathariguru (Education): 69/100
These are source-snapshot checks, not an execution of the deployed Pages Function. The source page identifies the 7-day window as 12–18 December and says the Indonesia table is rebuilt daily.
