# API Source Catalog — Share Apa Aja Studio

**Owner:** Phase 1 — Pencari Ide  
**Purpose:** category-matched discovery and supporting context for educational and motivational idea selection.

## Cross-topic sources

| Source | Use | Status / policy |
|---|---|---|
| Wikimedia REST / Wikipedia Action API | Search topic pages and provide encyclopedia context in every category | Public endpoints; summaries are orientation, not final evidence |
| Reddit Data API | Community questions, relatable experiences and possible story angles | Not connected. Requires approved official Data API access and compliance with Reddit's current Responsible Builder Policy. Do not use anonymous `.json` URL scraping as a substitute |
| API Ninjas Facts / Quotes | Daily facts and inspirational quotes | Not connected. Free plan excludes commercial use; requires a paid commercial plan. Do not activate without explicit cost approval |
| NASA APOD | Astronomy and natural phenomena | NASA has changed APOD delivery; legacy api.nasa.gov APOD is scheduled for retirement on 1 December 2026. Use the current NASA Science APOD endpoint and verify response format before treating it as operational |

## Category source mapping

| Category | RSS / editorial sources | API / structured data |
|---|---|---|
| Alam | ScienceDaily Environment; NASA Earth; RSSly science/environment sources | NASA APOD; Wikipedia |
| Fesyen & Kecantikan | Vogue Business; Allure; RSSly Design/Lifestyle | Wikipedia; no dedicated public no-key API selected |
| Gaya hidup | Lifehacker; Zen Habits; RSSly Lifestyle | Wikipedia |
| Hewan Peliharaan | PetMD; ScienceDaily Animals; Mongabay | Wikipedia; The Dog API and The Cat API require account API keys and plan/license review |
| Humor | RSSly Entertainment; selected comics feeds | JokeAPI, safe-mode enabled; English-language joke content must not be mistaken for Indonesian editorial copy |
| Kesehatan & Kebugaran | ScienceDaily Health; BBC Health | Wikipedia; Nutritionix is not enabled because new users no longer have public free API access |
| Konten Buatan AI | OpenAI News; Hugging Face Blog; DeepMind and other AI publisher feeds | Hugging Face Daily Papers; Wikipedia |
| Makanan & Minuman | Bon Appetit; Eater; RSSly Lifestyle/Health | TheMealDB free test key for development; public/commercial deployment terms must be checked |
| Olahraga | ESPN; BBC Sport; RSSly Sports | TheSportsDB public V1 key with rate limits; no premium V2 |
| Perjalanan | Atlas Obscura; travel publisher feeds | REST Countries; Wikipedia |
| Seni Kreatif | Colossal; Creative Boom/Bloq; RSSly Design | The Metropolitan Museum of Art Collection API |
| Tarian | Dance Magazine; BBC Culture & Arts; UNESCO news feed | UNESCO Intangible Cultural Heritage dataset/API; Wikipedia |

## Implementation behavior

- API results are displayed as **referensi kontekstual**, not as verified news articles.
- API content can suggest an idea or provide structured facts, but it does not satisfy the independent-publisher evidence gate by itself.
- Phase 1 must read and compare at least two independent publishers before accepting a news-based Creative Brief.
- Medical, nutrition, veterinary, and safety claims require authoritative domain-specific evidence; a general-purpose API or community post is insufficient.
- Quotes, jokes, and community posts require attribution and rights/policy review. Do not generate false quotations or attribute anonymous statements to named people.
- API endpoints with credentials remain disabled until a free plan, license, data use, and required server-side secret configuration have been reviewed. Never put API keys in browser code or source control.
- Do not introduce paid subscriptions, quotas, or billable usage without the user's explicit approval.

## Key and licensing review

| Source | Credential / cost caveat |
|---|---|
| NASA | Public demo access; respect rate limits and current endpoint lifecycle |
| Wikimedia | Public API; follow Wikimedia access policy and attribution requirements |
| JokeAPI + Official Joke API | No key; rate limit applies |
| TheMealDB | Test key 1 for development/education; production/public app may require supporter access |
| TheSportsDB | Public V1 key 123; 30 requests/minute currently documented; V2 is premium |
| The Met | No API key; Open Access records may be used under CC0, but check each item's rights metadata |
| UNESCO DataHub | Code is gated behind server-side UNESCO_API_KEY; not called until access key and CC BY-SA 4.0 attribution/share-alike obligations are reviewed |
| The Dog API / The Cat API | Account key required; free tier is limited to learning/hobby use and commercial license must be checked |
| Reddit | Official API access approval and terms required |
| API Ninjas | Commercial use requires paid subscription |
| Nutritionix | No public free tier for new users |
| Spoonacular | Free plan is limited to 50 points/day and requires a key; not enabled |

## Code integration state

The preview branch contains server-side discovery adapters for:
- Wikimedia / Wikipedia search and On This Day.
- NASA APOD current Science endpoint (Alam).
- JokeAPI and Official Joke API (Humor).
- Hugging Face Daily Papers (Konten Buatan AI).
- TheSportsDB public V1 (Olahraga).
- The Metropolitan Museum Collection API (Seni Kreatif).
- REST Countries (Perjalanan).

TheMealDB and UNESCO are implemented as optional server-side adapters but remain inactive until their secrets and usage terms are approved. The Dog API, The Cat API, Reddit Data API, API Ninjas, Nutritionix, and Spoonacular remain catalogued but are not activated. No credentialed source key is stored in repository code.

## Verification state

Source integration in code is not equivalent to live validation. Each source must pass an endpoint smoke test, schema validation, rate-limit handling, and a relevance check before it is marked operational. If a source fails, its diagnostic must be visible and the app must continue using the remaining sources.
