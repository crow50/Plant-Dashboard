# Handoff: Plant Dashboard domain model

Read `CONTEXT.md` (glossary) and `docs/adr/` first. This note covers what they don't: where things stand and what to do next.

**Active work**: a wayfinder map, GitHub issue #36 (https://github.com/crow50/Plant-Dashboard/issues/36), charts the route to a build-ready v1 plan. Resume it with `/mattpocock-skills:wayfinder 36` (4 research tickets resolved; the other 10 tickets are open sub-issues with GitHub dependencies). Research notes are in `.scratch/plant-dashboard-v1/research/`; several claims there are marked unverified because sources were blocked.

## Goal

A deployed, working app the owner can use on an Android phone, for a combined permaculture food forest homestead (edible raised beds, food trees, teas, herbs, berries). A "Garden" is anything the owner takes care of, from one office pot to the whole farm.

## State

- Branch: `ccr-841af063-bjxa4n`. No pull request has been opened (none was asked for).
- A design interview (grill) was completed and the owner confirmed the model. Nothing in `src/` has changed yet.
- `CONTEXT.md` and ADR 0001 (local-first + Google Drive sync) and 0002 (curated Plant Guides) are committed.

## Decisions (all confirmed by the owner)

- **Delivery**: installable PWA for Android; no native app. Free hosting only (no paid Cloudflare). No push notifications in v1.
- **Storage**: stored shape decided in the data model ticket (map #36): eight stores, stored Tasks, fresh start with no `localStorage` migration. IndexedDB, with an export/import file as a safety net. Google Drive app-data sync later. Single user now; sharing a Garden is deferred until there is a backend. Give every record a stable ID and `updatedAt`, and the Garden its own ID.
- **Areas** replace the fixed location-type list. An Area has a kind, an optional Permaculture Zone (0-5) and soil, and inherits the Garden's Hardiness Zone. Soil, pH and nutrient tests live on the Area. A pot is not an Area: a Plant grown in one has a Container (size, material, optionally its own rain and soil), see CONTEXT.md.
- **Greenhouse** is no longer a page or object; it can be an Area kind. The Garden Center is a low-priority storefront (affiliate links).
- **Plant** is always the thing in the Garden. **Plant Guide** is the read-only built-in reference; **Custom Plant Guide** is the owner's own. Delete (mistakes) is different from Removal (keeps history).
- **Schedule** is a list of **Tasks** (recurring or one-off). Completing a Task writes a **Log Entry** and creates the next Task from the real date. Rain counts as a watering.
- **Stage** is growth only. There is no `harvested` status. Harvest is repeatable, records the part taken and an optional amount. Removal has a reason.
- **Category** is replaced by **Layer**, **Uses** and **Lifecycle** on the Plant Guide.
- **Feeding**: Feeder Class (light/moderate/heavy); per-Stage Feeding Plan matched to Shed Supplies by NPK; heavy producers get suggested extra feeding from Harvest trends. All advisory, with a max rate and "check your product label".
- **Weather** is advisory only and never changes Tasks silently.
- **Shed**: Supplies link to Log Entries. Units convert within mass and within volume; an optional per-Supply equivalence covers mass to volume. Stock never shows negative (floors at 0, shows "restock", flags the shortfall) and every deduction can be overridden.
- **Today view** is organised by Area (ordered by Permaculture Zone, nearest first), with batch completion, per-Plant exceptions, and skip vs snooze.
- **Guild** is a kind of Area (a place where Plants that support each other are grown together), not a label. A Plant is in one Area, so at most one Guild. Plant Guides list companions and bad neighbours, shown as suggestions and warnings in any Area.
- **Plant Guide data** is curated from USDA, extension-office and Wikipedia/Wikidata sources, with a source and reviewed marker. Tune the first set to the owner's region (the owner mentioned Florida sources; confirm the homestead's region) and make planting calendars depend on Hardiness Zone.

## Where the current code disagrees

- `Schedule` is a frequency (`frequencyDays`); `lastDate`/`nextDate` are unused.
- `PlantStatus` includes terminal `harvested`, and the scheduling helpers permanently exclude those plants.
- Plants carry their own soil fields; `LocationType` is a fixed list including `greenhouse`; `Greenhouse.tsx` is really the Garden Center.
- `PlantCategory` conflates form, use and lifespan. The catalog has 21 entries with no shrubs, teas, nuts or vines.
- `FertilizerEntry.product` is free text with no link to `ShedSupply`.
- Data is in `localStorage` (key `plant-dashboard-v1`); there is no PWA manifest or service worker.

## Suggested build order

1. Deployable PWA shell, IndexedDB storage, export/import.
2. Core model: Areas, Tasks, Log Entries, Removal, Stage.
3. Today view with batch completion.
4. Shed-to-Log-Entry link, then the first curated Plant Guides.
5. Google Drive sync.

Ask the owner which step to start before building. Use test-first for the scheduling and unit-conversion logic.

## Deferred

Multi-user, a backend, Garden Center storefront, push notifications, per-plant counts, importing from third-party databases (check licenses first).

## Working notes

- Commit trailers and the session link are required by the harness; do not open a PR unless asked.
- Feeding rates are the highest-risk data; never present them as authoritative.
