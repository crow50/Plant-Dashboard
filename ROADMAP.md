# Roadmap

*Draft v2.2, 2026-10-01. "Plant Dashboard" is a working name, and so is the business it
will likely sit under (Baker Technical Operations). Windows are indicative only: every
phase ends at a gate (a "done when" line), and the plan is re-cut at each gate.*

Companion documents: [docs/INSPIRATION.md](docs/INSPIRATION.md) (what other tools do
and what to take from them). Still to write: `docs/DECISIONS.md`,
`docs/THREAT-MODEL.md`, `CLAUDE.md`.

---

## Vision

A self-hostable, open-source garden and food-forest system for small growers:
**design it, run it, and watch it mature over years.** The same property can hold
annual beds, a market garden and a perennial food forest, and the software treats
all three as first-class. **Permaculture design comes first** among the grower
features.

## Where it fits

| Family | Examples | Strong at | Missing |
|---|---|---|---|
| Annual-bed planners | GrowVeg, Almanac, Planter, Seed to Spoon, Seedtime | Layout, frost-date calendars, rotation | Permanent plants, per one competitor's review |
| Market-garden planners | Tend, Market Garden Planner, Qrop, AgSquared | Succession plan, tasks, harvest | Perennials, design |
| Permaculture design tools | LiveStacks, Canopy, SAGE, Agroforestry Design Tool | Maps, guilds, layers, growth over time | Day-to-day operations |
| Farm record-keeping | farmOS | Flexible asset and log model, self-hosted | Opinionated plant knowledge and advice |

No one combines design, operations and decades of time, openly and self-hostably.
That is the lane.

## Principles

Full text in [docs/INSPIRATION.md](docs/INSPIRATION.md). **Confirmed:** undo instead
of confirm dialogs. **Proposed, not yet confirmed:** capture before categorisation; a
photo is the record; perennials are first-class; observe, then prescribe; advice
explains itself; portability both ways; plain copy.

## How we build

DOOM (`../DOOM`) is the guidepost for *how*, not for *what*. It is a separate project
and several of its decisions are the opposite of what this one needs.

**Carried over**
- **Threat model before code.** STRIDE against trust boundaries, with explicit
  non-goals. It is written before the P2a server code, and every control traces to a
  named threat.
- **`docs/DECISIONS.md`.** Numbered decisions that say *why*, including what each one
  does not cover.
- **Docs that are checked against code.** A claim cited as evidence must run where
  the claim is checked. DOOM's own audit found false claims in its docs, and its
  `make lint` now checks the ledger against the code.
- **`make` is the interface:** `init`, `up`, `upgrade`, `seed`, `test`, `lint`,
  `backup`.
- **Deployment shape:** Caddy in front, app, Postgres on an internal network, secrets
  as files not environment variables, non-root, read-only rootfs, `cap_drop: ALL`,
  two database roles (owner and app).
- **Tenant isolation as a `WHERE` clause**, 404 never 403, and a test that walks the
  route map and fails on any unclassified endpoint.
- **One source of truth for every field bound**, shared by client and server (a
  shared TypeScript schema package here).
- **Quantity changes computed by the database**, not read-modify-write (DOOM D-18).
- **Upload hygiene:** re-encode images, strip EXIF (including GPS), reject SVG and
  archives, generated filenames, optional ClamAV scan.
- **No server-side fetching of user-supplied URLs.**
- **CSV export that escapes formula prefixes** (DOOM D-26), and the same on import.
- **Supply chain:** hash-pinned lockfiles, SHA-pinned CI actions, Renovate batching,
  gitleaks, semgrep, trivy, SBOM scans, semver tags published to GHCR with a
  tag-equals-version gate.
- **Docs that list what is *not* done, and why.**

**Deliberately different here** (two projects, two answers)

| Topic | DOOM | Plant Dashboard |
|---|---|---|
| Accounts and sync | No cloud sync, no accounts service, single account | Accounts and sync; self-hosted and hosted from one codebase |
| Inventory | DOOM *is* inventory, and not every user will run it | Plant Dashboard has its own Shed. DOOM and others plug in as optional providers. |
| Password reset by email | None (D-12) | Hosted users need a recovery path; SMTP optional for self-hosters. To be decided. |
| What the data reveals | A map to physical property | A farm location, crop and input records, plus content other people read (a plant library that can poison someone if wrong) |
| Sharing | Tokenised links | A public community library with moderation |
| Stack | Python, Flask, SQLAlchemy, Redis | TypeScript end to end (decided 2026-10-01) |
| Origin | Secure-coding coursework | A product, probably under a business |
| Licence | None found in the repository root | Under review. AGPL-3.0 was the first choice, but it does not reserve hosting (decision 12). |

---

## Phases

Size is S, M, L or XL. "Done when" is the gate.

### Horizon 1: Foundation (indicative Oct to Dec 2026)

**P0. Foundations (S)**
Licence decision (decision 12), README, CI (lint, tsc, vitest), `CLAUDE.md`, merge the
import-backup branch, settle the other two stale branches, a CLA, brand name in one
constant, first decisions recorded, threat model drafted.
*Done when:* CI is green and the decisions and threat model exist.

**P1. Data model for beds, forests, stock and time (M to L)**
Still `localStorage`. Iterating a schema is cheap before there is a server.
- A shared **schema package** (TypeScript, with runtime validation) is the single
  source of truth for every field bound. The web app uses it now; the server will.
- Hierarchy: Workspace, Site, Area (garden, greenhouse, field, indoor, food forest),
  Bed or Plot, Planting.
- A **Planting** covers an annual succession in a bed and a single perennial tree
  alike: quantity, kind (annual, biennial, perennial, tree, shrub, vine, fungus),
  age and lifecycle stage rather than only "days grown".
- Optional geometry on sites, areas, beds and plantings (GeoJSON, stored as data now,
  drawn on a map in P5). Optional `guild` link. Per-area microclimate offset.
- Soil belongs to the bed as dated records, including organic matter, mulch, compost
  and cover crops, not just ppm and NPK.
- An append-only **event log**: watering, feeding, amendment, inspection, observation,
  pruning, grafting, harvest. Each event targets a planting or a bed and carries
  quantities and a `created_by`.
- **Stock as events too.** A supply item has a kind (consumable, durable, seed lot);
  its quantity is computed from purchase, use and correction events rather than being
  an editable number. Applying an amendment can draw stock down. Purchase events can
  carry a vendor, unit price and a receipt reference.
- **Undo, not confirm.** Deletes are soft (`deletedAt` tombstones, which also suit
  sync) with an undo path and a trash view, and a purge window after which data is
  really gone.
- UUID ids, `updatedAt`, a schema version, metric internally, user chooses units,
  plain dates in the site's timezone. Stop relying on array order for "latest".
- Export and import of JSON v2.
*Done when:* you can model your real beds and a few trees, log a harvest, undo a
delete, and round-trip the data.

**P2a. Server MVP: accounts and sync (L)**
- TypeScript API (Hono or similar) and Postgres with migrations, sharing the schema
  package. Compose file for self-hosters, `make` targets.
- Every row scoped by `workspace_id`, with the route-walk test for isolation.
- Sync is plain REST with optimistic updates. Logs merge; other records use
  per-record versions. No CRDT, since mostly-online is enough.
- Import existing local data into an account.
*Done when:* you run your real garden on your own instance and a second device sees
the same data. **Daily-driver alpha.**

### Horizon 2: Trust, the field and the shed (indicative Jan to May 2027)

**P2b. Hardening and hosted staging (M to L)**
Security headers and sessions, rate limiting that fails closed, backups with a tested
restore, secrets as files, internal TLS, the pipeline, then a hosted staging
instance on managed Postgres with a few friendly testers. Target ASVS Level 1 first;
Level 2 before a public beta.
*Done when:* a restore from backup has been rehearsed and the pipeline gates a release.

**P3. Field-ready (M)**
Installable PWA and a phone-first redesign. Photo-first capture: a photo alone is a
valid log entry. Quick actions ("water this bed", "harvest 3 lb"). Fixed **photo
points** for time-lapse of a tree or a bed. Reminders by email and web push.
*Done when:* you use it from the field for a full week.

**P4. Plant library v2 (M)**
- Species, cultivar and custom variety, with provenance (curated, imported, user),
  a `verified` flag and optional lineage. **Fields are optional and carry per-field
  provenance**, because imported data will be incomplete.
- Permaculture fields: layer, functions, edible parts, mature height and spread,
  lifespan, family, chill hours, frost tolerance.
- **Region-aware invasive and regulated warnings**, and toxicity flags.
- Seed the library from a pinned **OpenFarm snapshot** (CC0, 340 crops) as an
  *unverified scaffold*, never as a source for edibility or safety claims. See
  INSPIRATION section 2 for what it does and does not contain.
- Private custom plants; sharing waits for P8.
- Import only from sources whose licence allows it.
*Done when:* you can add your own variety, and a plant that is invasive in your
region says so.

**P4b. Shed v2 and inventory integrations (M)**
- Plant Dashboard's **own inventory**: soil, fertiliser, amendments, treatments,
  tools, containers and seed lots, in the sites where they are kept.
- Stock computed from events (see P1); low-stock and expiry lists; seed viability.
- CSV import and export both ways.
- An **inventory provider interface**. The built-in Shed is the default and works on
  its own. External providers implement a small contract and are configured by the
  administrator, never by a user-supplied URL. **DOOM's side of the integration is
  built on DOOM's own roadmap.** DOOM currently has no API (only a CSV export on the
  account page), so the first bridge is CSV plus an external reference on an item.
  Other candidates (Grocy, Homebox, InvenTree): check their APIs before committing.
*Done when:* logging an amendment reduces stock, a low-stock list appears, a CSV
round-trips, and an item can carry a reference to an external system.

**P4c. Receipt capture (M)**
Photograph a receipt and be asked what to add to the Shed.
- Capture first, decide later: the photo (or an uploaded or pasted e-receipt) is saved
  immediately with no decisions required.
- Extraction of merchant, date, totals and line items (name, quantity, size, price).
  Engines are pluggable. The default is a light local OCR that runs on a Raspberry Pi.
  Cloud document AI or a vision model are optional, configured by the administrator,
  off by default, because the image leaves the machine.
- A review screen: each line gets a suggested Shed category and parsed details (for
  example NPK from "10-10-10", size from "50 lb") with **Add, Skip or Edit**. Nothing is
  added without a tap, and undo applies. Non-garden lines are skipped, and that choice
  is remembered.
- Result: purchase events in the Shed linked to the receipt. For repeat purchases the
  mapping from retailer and product code or abbreviation to a Shed item is remembered
  per workspace.
- Receipt images are sensitive (card fragments, loyalty numbers, store location):
  behind auth, EXIF stripped, an option to delete the image after review, a retention
  window.
- Built against real, redacted receipts you supply, before the engine is chosen.
*Done when:* a real receipt becomes correct Shed purchases with at most a few edits,
on a Raspberry Pi with no cloud engine.

### Horizon 3: Design and plan (indicative Jun 2027 to Jan 2028)

The 12-month checkpoint falls inside P5: map and guilds done, time view in progress.

**P5. Permaculture design studio (XL, in three chunks) — first**
- **P5a. Site map.** Draw sites, areas, beds, water features and structures on a map;
  place plantings as points; zones 0 to 5 and sectors as overlays; optional elevation
  and contours. GeoJSON, no PostGIS yet.
- **P5b. Layers and guilds.** Vertical-profile view; guild builder with an explainable
  check that the functions a guild needs are covered; companion relationships;
  establishment plans.
- **P5c. Time and observation.** Canopy circles that grow with age; a design-year
  slider (year 0, 3, 10, 20); nurse-species timeline; SADIMET-style site survey and
  analysis notes.
*Done when:* you can design a food-forest block, see it at year 10, and then log
against the plantings you actually put in the ground.

**P6. Planning for annuals and market beds (L)**
Frost-date-aware season calendar, succession generator with batch editing, rotation
check by plant family, bed-occupancy timeline, tasks generated from the plan,
yield per crop, bed and season.
*Done when:* you plan next season and run it from the task list.

### Horizon 4: Advice and public launch (indicative 2028)

**P7. Smart advice (M)**
Rules-based and explainable; no LLM.
- Weather-aware scheduling: skip watering ahead of forecast rain; shift with heat.
- **Establishment versus established:** new perennials get watering for their first
  seasons, established ones do not get routine watering or feeding.
- Soil diagnosis from tests and what is in the Shed, including organic-matter and
  mulch advice.
- A problem guide that stays within diatomaceous earth, neem oil, beneficial insects
  and similar, each with bee-safety and label caveats; "get help" buttons that open
  a prefilled community post and an image search.
*Done when:* every recommendation shows why.

**P8. Community library and public beta (L)**
Public sharing with verified versus community labels, reporting, moderation, a
content licence in the terms, and a required source or note for edible and medicinal
claims. Terms, privacy policy, GDPR export and delete (which must really purge,
despite undo), transactional email, billing with a free tier, hosted-service basics
(monitoring, rate limits, error tracking, backups), trademark and domain check.
*Done when:* a stranger can sign up, use it and leave with their data.

### Horizon 5: Long term (2028 onward, themes not phases)

- **Teams and roles.** Segregation of duties becomes real once a second person can
  write to a farm. `created_by` on every event since P1 makes this cheap.
- **Seed library and breeding.** Germination tests, grafts and cuttings, selection
  records per generation, lineage across the community library.
- **Interoperability.** farmOS import and export, GeoJSON and CSV, a documented
  public API.
- **Regenerative metrics.** Organic-matter trend, yield per area over years, input
  tracking, biodiversity observations (link out to iNaturalist).
- **Hardware.** QR or NFC tags on trees and beds; soil-moisture and weather-station
  sensors through an integration such as Home Assistant.
- **Animals.** Chickens, bees and livestock as part of the system.
- **Reach.** Translations, a native app if the PWA falls short, offline sync if
  demand appears.
- **Parked.** A conversational assistant; 3D design; marketplace; sales and CSA.

---

## Cross-cutting tracks

| Track | Standing work |
|---|---|
| Security and privacy | Threat model first; the farm address is the most sensitive field (DOOM's D-24 applies); strip photo GPS; location of poachable plants; tenant isolation tests; library safety review; **undo versus erasure**: soft-deleted data needs a purge window and account deletion must really delete |
| Quality | Tests ship with features, not as standalone PRs; CI gates real failures; docs checked against code |
| Data and licensing | Per-source licence log; data licence separate from code licence; verified versus community kept distinct |
| Ops and cost | Managed Postgres, backups tested, cost per user tracked from the first hosted tester; weather and geocoding served from a cache behind a commercially licensed provider |
| Business | Licence under review (decision 12) plus a CLA; free self-host, paid hosting and convenience; a trademark policy; naming and trademark check before public beta |

## Decisions

| # | Decision | Status |
|---|---|---|
| 1 | API language | **Decided 2026-10-01: TypeScript**, shared schema package |
| 2 | Database | Recommended: Postgres only, with migrations. Not yet confirmed. |
| 3 | Auth | Recommended: self-hostable library; passkeys and recovery codes so email is optional for self-hosters. Decide in P2a. |
| 4 | Account recovery on hosted | Recommended: email reset for hosted, off by default for self-host. Decide in P2a. |
| 5 | Zones | Recommended: derive from lat/lon and winter minimum temperature, with manual override. Spike in P1. |
| 6 | Map stack | Recommended: MapLibre or Leaflet with GeoJSON; PostGIS only if queries demand it. Decide in P5a. |
| 7 | Plant data | Own curated core, licensed imports, OpenFarm CC0 snapshot as a scaffold; ask Permapeople about commercial terms. Decide in P4. |
| 8 | Library content licence | Open. Choose before P8. |
| 9 | Order of design versus planning | **Decided 2026-10-01: permaculture design (P5) before annual and market planning (P6)** |
| 10 | Inventory | **Decided 2026-10-01:** Plant Dashboard has its own Shed with an optional provider interface. DOOM's integration is built on DOOM's roadmap. |
| 11 | Undo model | **Principle confirmed 2026-10-01.** Open: purge window length. |
| 12 | Licence | **Open, under review 2026-10-01.** Goal: every feature free to run; hosting for others reserved; the name stays yours. AGPL does not do this. Candidates: FSL, ELv2 or BSL, plus a trademark policy and a CLA. Have a lawyer review before the first release. Decide in P0. |
| 13 | Receipt extraction engine | Recommended: light local OCR by default, optional pluggable engines. Decide after testing on your real receipts. Decide in P4c. |

## Risks

- **Scope.** P5 is the biggest item by far. Mitigation: three chunks, each shippable.
- **Plant-data licensing** can block the library. Mitigation: own core first, licence
  log, ask before building on a source.
- **Thin seed data.** The free sources lack the permaculture fields (layers,
  functions, lifespan). Mitigation: own curation and a Permapeople conversation;
  until then the design studio runs on data you enter.
- **Library safety.** Wrong edible or medicinal information can hurt someone.
  Mitigation: verified tier, mandatory sources, toxicity flags, a visible disclaimer.
- **Hosting for strangers** is new to the owner. Mitigation: managed services, staging
  with friendly testers first, cost tracked early.
- **Third-party APIs** (weather, geocoding, zones) have non-commercial or US-only
  terms today. Mitigation: replace before any paid tier.
- **Integration timing.** The DOOM bridge depends on DOOM shipping its integrations.
  Mitigation: the provider interface and CSV work on their own.
- **Licence mismatch.** The first choice (AGPL) does not reserve hosting. Relicensing
  after a public release is what cost other projects their community goodwill, so decide
  before the first public commit.
- **Receipt accuracy and privacy.** OCR on thermal receipts is imperfect, and receipts
  carry personal data. Mitigation: a review step instead of auto-adding, a local-first
  engine, sensitive-data handling.
- **Agent churn.** Mitigation: the PR guardrails in `CLAUDE.md`; every PR traces to
  this roadmap.

## Changelog

- 2026-10-01: v2.2. Licence put under review (AGPL does not reserve hosting); receipt
  capture added as P4c.
- 2026-10-01: v2.1. Permaculture design before annual planning; TypeScript decided;
  Shed kept as Plant Dashboard's own inventory with a provider interface (new P4b);
  undo confirmed as a principle and designed into P1; OpenFarm added to the plant-data
  plan; DOOM integration left to DOOM's roadmap.
- 2026-09-30: v2. Added permaculture and food-forest design, perennial-first data
  model, build guideposts from DOOM, plant-data licensing findings, long-term
  horizon. Replaces the first draft that lived only in chat.
