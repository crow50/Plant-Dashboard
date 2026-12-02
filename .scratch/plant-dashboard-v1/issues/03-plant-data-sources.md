# Plant data sources: terms and fields

Type: research
Status: resolved
Blocked by: none

## Question

For the Plant Guide fields in CONTEXT.md (Layer, Uses, Lifecycle, Feeder Class, per-Stage Feeding Plan, harvest guidance, companions, bad neighbours, zone ranges), which of USDA PLANTS, UF/IFAS extension, and Wikipedia/Wikidata can supply each field, and what are their reuse terms (public domain, attribution, share-alike)? Say which fields no source covers. Write findings to research/03-plant-data-sources.md.

## Answer

Findings: [research/03-plant-data-sources.md](../research/03-plant-data-sources.md). Caveat: the research session's proxy blocked the USDA, IFAS and Wikipedia/Wikidata hosts, so no primary page was read. Claims come from search summaries and are tagged in the note (summary, from memory, or UNVERIFIED), with a re-verification checklist.

- **USDA PLANTS**: text and data reported as not copyrighted and free for any use (cite it); images need per-image credit. Supplies identity, Lifecycle (duration) and a rough Layer (growth habit). Its fertility field is a poor match for Feeder Class.
- **Wikidata**: CC0. **Wikipedia text**: CC BY-SA 4.0, so share-alike applies to adaptations.
- **UF/IFAS**: three conflicting licence statements, the strictest being CC BY-NC-ND 4.0. Treat the prose as not copyable or adaptable in-app; link out or ask permission. Facts can still inform our own wording.
- **No source covers**: per-Stage Feeding Plan, Feeder Class, companions and bad neighbours (extension sources say charts lack science), food-forest Layer values, a complete Uses tag set, structured harvest guidance, or free per-plant hardiness-zone ranges.
- Implication for ADR 0002: it names university extension as a source to draft from. Revisit that wording; extension material is a reference for facts, not text to adapt.
