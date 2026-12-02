> **Migrated to GitHub.** The live map is issue #36 (https://github.com/crow50/Plant-Dashboard/issues/36), with the tickets as sub-issues. This file and `issues/` are a snapshot from before the move and are not maintained. The research notes in `research/` are still the source and are linked from the GitHub issues.

# Map: Plant Dashboard v1

## Destination

A **build-ready plan** for v1: an installable Android PWA for one user, built on the model in `CONTEXT.md`. The map is done when every decision needed to slice the build into issues is made and nothing is left to decide. Decisions only; no application code.

## Notes

- Read `CONTEXT.md`, `docs/adr/` and `docs/handoff.md` before any ticket.
- Use the glossary terms. When a term is settled, update `CONTEXT.md`.
- Prefer a prototype ticket when the question is "how should it look or behave".
- Feeding amounts are the highest-risk data; never present them as authoritative.
- The owner uses an Android phone. v1 is single-user with free hosting only (no paid Cloudflare).
- Research findings live in `.scratch/plant-dashboard-v1/research/`.

## Decisions so far

<!-- one line per resolved ticket: [title](issues/NN-slug.md): gist -->

- [Drive sync from a browser-only app](issues/02-drive-sync-from-browser.md): feasible with the non-sensitive app-data scope, but foreground-only (no refresh token, no dependable background sync); partly unverified, so spike on a device before the sync design.
- [Plant data sources: terms and fields](issues/03-plant-data-sources.md): USDA (public) and Wikidata (CC0) cover identity, Lifecycle and rough Layer; IFAS prose is possibly non-adaptable; Feeding Plan, Feeder Class, companions, food-forest Layer and Uses have no source and must be curated; partly unverified.
- [PWA and Android constraints](issues/01-pwa-android-constraints.md): installable on Android Chrome with a manifest and service worker; Cloudflare Pages Free fits a static SPA; storage persistence is not guaranteed, so export or Drive sync stays the real backup; choose the service-worker update mode before first release; a few points unverified.
- [External services the app already calls](issues/04-external-services.md): rate limits are fine for one user; Open-Meteo needs attribution and is non-commercial; the Nominatim call is buggy (dropped User-Agent, coordinates never saved); the zone lookup host may be wrong (`.com` vs `.org`); store the zone and coordinates once on the profile; nothing tested live.

## Open tickets (frontier and blocked)

- [Data model and storage shape](issues/05-data-model-and-storage.md) (grilling)
- [Today view](issues/06-today-view-prototype.md) (prototype)
- [Homestead plant list and region](issues/07-homestead-plants-and-region.md) (task)
- [Scheduling and recurrence](issues/08-scheduling-and-recurrence.md) (grilling, blocked by 05)
- [Units and Supplies](issues/09-units-and-supplies.md) (grilling, blocked by 05)
- [Plant Guide schema](issues/10-plant-guide-schema.md) (grilling, blocked by 03, 07)
- [PWA shell, hosting and deploy](issues/11-pwa-shell-and-hosting.md) (grilling, blocked by 01)
- [Drive sync design](issues/12-drive-sync-design.md) (grilling, blocked by 02, 05)
- [Feeding suggestions](issues/13-feeding-suggestions.md) (grilling, blocked by 09, 10)
- [Weather and zone lookup services](issues/14-weather-and-zone-services.md) (grilling, blocked by 04)
## Not yet specified

- **Plant Guide authoring workflow**: how drafted guides are reviewed and published into the app, including the reviewed marker. Waits on the schema.
- **Region and Hardiness-Zone planting calendars**: how the Plant Guide expresses "when to plant" by zone. Waits on the schema and the data sources.
- **Setup and onboarding**: creating the Garden Profile and first Area on a phone.
- **Guild and compatibility UX**: where suggestions and warnings appear.
- **Weather advisory rules**: frost thresholds, rain skips. Waits on the services decision and the Plant Guide schema.
- **Export/import file format and backup reminders.**
- **Test strategy and CI** for the PWA. Waits on the shell decision.

## Out of scope

- **Garden Center storefront and affiliate links**: low priority, owner-confirmed, beyond a v1 plan.
- **Sharing a Garden with other people, and any backend**: deferred by ADR 0001.
- **Push notifications**: not in v1.
- **Importing third-party plant databases**: deferred by ADR 0002.
- **Per-plant counts inside a patch**: a later extension.
