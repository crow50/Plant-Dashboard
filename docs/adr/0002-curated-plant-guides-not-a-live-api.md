# Plant Guides are curated and bundled, not fetched from a live third-party API

Plant Guides ship with the app as curated data drafted from public sources (USDA, university extension offices, Wikipedia/Wikidata) and tuned first to the owner's own region, then expanded. Each guide records its source and whether a person has reviewed it. We rejected depending on a live plant API because services disappear (OpenFarm shut down in April 2025) and because none of the public sources have the fields this app needs (Layer, Feeder Class, per-Stage Feeding Plan, harvest guidance), so someone has to curate them either way.

## Consequences

- Feeding amounts and rates are the highest-risk fields and are always shown as "check your product label".
- Wikipedia text is share-alike, so we record facts rather than copying wording; USDA data-use terms are checked before any bulk import.
- Users add their own plants as Custom Plant Guides; the built-in set is read-only.
