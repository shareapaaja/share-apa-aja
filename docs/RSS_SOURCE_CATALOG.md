# RSS Source Catalog — Share Apa Aja Studio

**Purpose:** discover category-relevant educational and motivational content ideas for Phase 1 — Pencari Ide.

## Directory inputs

- RSSly directory: https://rssly.io/feeds
- Feeder popular feeds: https://feeder.co/knowledge-base/rss-content/popular-rss-feeds/

RSSly currently presents 152 curated feeds across 15 source topics (Tech, News, Programming, Science, AI, Gaming, Crypto, Sports, Design, Finance, Security, Entertainment, Health, Lifestyle, and Startups). This is a live third-party directory and its count and feed list can change. Feeder is a separate popular-feed directory; it does not promise that every listed feed is suitable for every category.

## Application category mapping

| Studio category | RSSly source topics queried | Feeder title matching |
|---|---|---|
| Alam | Science, News, Health | nature, environment, science, climate, earth, wildlife |
| Fesyen & Kecantikan | Design, Lifestyle, Entertainment | fashion, beauty, style, design |
| Gaya hidup | Lifestyle, Health, Finance, Security, Startups, Design | lifestyle, wellness, psychology, productivity, habits, culture |
| Hewan Peliharaan | Science, Health, Lifestyle | pet, animal, veterinary, cat, dog, wildlife |
| Humor | Entertainment, Gaming | comics, humor, satire, xkcd, Explosm, Oatmeal |
| Kesehatan & Kebugaran | Health, Science, Sports | health, fitness, wellness, nutrition, exercise |
| Konten Buatan AI | AI, Tech, Programming, Security, Startups | AI, artificial intelligence, machine learning, technology, programming, robotics |
| Makanan & Minuman | Lifestyle, Health | food, cooking, recipe, culinary, nutrition, Eater, Serious Eats, Tasty |
| Olahraga | Sports, Science | sports, football, soccer, basketball, tennis, cricket, motorsport |
| Perjalanan | Lifestyle, News, Science | travel, traveler, destination, geography |
| Seni Kreatif | Design, Entertainment, Lifestyle | art, design, creative, illustration, photography, music, craft |
| Tarian | Entertainment, Design, Lifestyle | dance, choreography, performance, arts, culture |

## Ingestion rules

1. Discover feed URLs from the relevant RSSly topic pages and Feeder's popular-feed page at search time.
2. Keep only HTTP(S) URLs; reject local/private-network targets.
3. Deduplicate URLs across both directories and existing publisher feeds. Normalize hostname casing, trailing slash, and URL hash before comparing.
4. Fetch each selected feed and parse RSS or Atom. A feed is operational only when fetch and parse both succeed and entries are returned.
5. Apply category-specific keyword relevance, date freshness, publisher trust, and article deduplication.
6. RSS metadata is a discovery signal only. For a final news Creative Brief, the research stage must read substantive article content and compare at least two independent publishers.
7. Keep failures visible. Never represent directory listings as live feeds, or RSS popularity as TikTok virality.
8. Do not force a result count. If a category has no relevant and sufficiently verified ideas, show that no eligible result was found.

## Ownership boundaries

- Phase 1 — Pencari Ide owns category selection, idea discovery, RSS ingestion, source research, verification, and Creative Brief.
- Phase 2 — Penulis Narasi owns narration writing from the idea selected by the user.
- RSS ingestion must not generate narration or bypass the user's idea-selection step.

## Verification status

The directory pages and feed URLs have been reviewed as source candidates. Runtime availability, parser compatibility, and article readability still require live endpoint testing. A directory URL is not considered validated until the deployed preview successfully fetches and parses it.

## Additional category-specific publisher feeds

The following feeds were added as candidate sources alongside RSSly and Feeder directory discovery. Their operational status is not yet confirmed by a live preview test.

| Category | Candidate feeds |
|---|---|
| Fesyen & Kecantikan | Vogue Business; Allure |
| Gaya hidup | Lifehacker; Zen Habits |
| Hewan Peliharaan | PetMD; ScienceDaily Animals |
| Kesehatan & Kebugaran | ScienceDaily Health |
| Konten Buatan AI | OpenAI News; Hugging Face Blog |
| Makanan & Minuman | Bon Appetit; Eater |
| Olahraga | ESPN; BBC Sport |
| Perjalanan | Atlas Obscura |
| Seni Kreatif | Colossal |
| Tarian | Dance Magazine; UNESCO news feed |

See [API_SOURCE_CATALOG.md](./API_SOURCE_CATALOG.md) for structured API sources, activation conditions, credentials, and license restrictions.
