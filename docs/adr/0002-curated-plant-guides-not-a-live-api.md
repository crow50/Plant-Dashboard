# Plant Guides are curated and bundled, not fetched from a live third-party API

Plant Guides ship with the app as curated data drafted from public sources (USDA, university extension offices, Wikipedia/Wikidata) and tuned first to the owner's own region, then expanded. Each guide records its source and whether a person has reviewed it. We rejected depending on a live plant API because services disappear (OpenFarm shut down in April 2025) and because none of the public sources have the fields this app needs (Layer, Feeder Class, per-Stage Feeding Plan, harvest guidance), so someone has to curate them either way.

## Consequences

- Feeding amounts and rates are the highest-risk fields and are always shown as "check your product label".
- Wikipedia text is share-alike, so we record facts rather than copying wording; USDA data-use terms are checked before any bulk import.
- Users add their own plants as Custom Plant Guides; the built-in set is read-only.

## Amendment: extension sources and review markers

Settled in the Plant Guide schema ticket.

- USDA PLANTS and Wikidata may supply facts (identity, a Lifecycle hint, rough growth habit). University extension publications (UF/IFAS) appear to be published under terms that forbid adaptation (CC BY-NC-ND), so their prose is reading material and an outbound link, never copied or reworded into a guide. We write guidance in our own words from plain facts. Wikipedia prose is share-alike, so facts only. These terms were read from search summaries, not the primary pages, so they are re-checked before any bulk import. (Re-read on the primary pages on 2026-12-14 and confirmed; see the research note.)
- Provenance is recorded per guide as a list of sources, and review is recorded per section (core, feeding, companions) rather than per guide, so unreviewed feeding data cannot hide behind reviewed identity data. Feeding amounts are shown only when the feeding section is reviewed; a Custom Plant Guide's amounts are the owner's own and are labelled as such.
