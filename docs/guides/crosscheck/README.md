# Plant Guide cross-check tables

One table per built-in Plant Guide in src/data/guides. Each was written when the guide was drafted for #71, and it records:

- each claim in the guide,
- which sources backed it,
- where the sources disagreed,
- which value was kept and why.

The file name matches the guide's slug. A table describes the revision named in its heading. The blueberry table is for revision 1, and revision 2's changes are in PR #107.

These tables are a stopgap. They are plain records, not a store, and nothing reads them. Per-claim provenance (source, field, value, retrieved-at) and a W3C PROV-DM document per guide are built in #106, for blueberry first: see [truth finding](../../plant-guides.md#truth-finding-report). A guide without them yet has only its table, the closest record of which source each value was derived from (wasDerivedFrom). Each guide's sources list and review stamps stay the source of truth.

From now on, each new guide's table is committed with the guide.
