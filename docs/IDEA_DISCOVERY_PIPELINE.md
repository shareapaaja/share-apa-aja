# Idea Discovery Pipeline — Share Apa Aja Studio

## Pipeline contract

1. Category selection determines the RSS, API and search terms used.
2. RSS and Atom feeds are parsed server-side into normalized JSON records.
3. Category RSS feeds are attempted first. If fewer than three category-relevant records are available, the server queries Google News RSS in Indonesian for that category.
4. RSS and Google News records are candidates, not verified facts. Google News links are only discovery pointers; the original publisher page must be fetched and read by the research stage.
5. The research stage must read at least two independent publisher domains before it can produce an accepted Creative Brief.
6. The research model creates a Raw Seed: exactly one core fact, one educational angle, one motivational angle, and source-backed evidence. It must not write a script, narration, dialogue, or voice-over.
7. The selected idea and Raw Seed are handed to Phase 2 — Penulis Narasi. Only Phase 2 writes the narration.

## RSS parsing

The idea discovery endpoint uses fast-xml-parser to parse RSS, Atom and RDF-style feeds. It normalizes item title, summary/content, link, publication date and source metadata. Invalid feed responses are isolated as source failures so one bad feed does not stop the category search.

## Google News RSS fallback

The fallback runs only when fewer than three category-relevant items are found in configured RSS sources. The search phrase is mapped by category and restricted to the recent seven-day window. Results are deduplicated with the other source candidates and still pass the same category relevance, date and publisher verification gates. Google News is not treated as the publisher or as proof.

## Raw Seed schema

- coreFact: one factual statement supported by the articles actually read.
- educationalAngle: one concise learning perspective.
- motivationalAngle: one grounded, non-preachy motivational perspective.
- evidence: publisher, original article URL and the specific supported claim.

If evidence is insufficient, the endpoint must fail rather than invent a Raw Seed.

## Safety and scope

- This change is limited to the preview branch.
- No main branch, production deployment, shared database or paid API changes.
- API references remain contextual material and cannot substitute for independent publisher evidence.
- Live source availability, full build and end-to-end runtime behavior still require preview verification.
