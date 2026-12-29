## Agent skills

### Issue tracker

Issues live in GitHub Issues for `crow50/Plant-Dashboard` (use `gh api` REST in cloud sessions). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Phone testing

`npm run phone` walks the app on the shared Android test phone over wireless adb. Ask the other sessions before using it. See `docs/phone-testing.md`.

### Review screenshots

`npm run screenshots` writes a fixed set of phone and desktop pictures to `screenshots/latest/`, for a UI review. See `docs/screenshots.md`.

## Provenance

Our provenance standard is **W3C PROV-DM**. Use its vocabulary (entity, activity, agent, `used`, `wasGeneratedBy`, `wasAssociatedWith`, `wasDerivedFrom`, `wasAttributedTo`) wherever you describe or record who did what to what, including internal tracking such as handoffs, PR descriptions and issue notes. For your own work: the session is an activity, commits and files are entities, you are a software agent acting on behalf of the human.

- **Use the `prov` library** ([trungdong/prov](https://github.com/trungdong/prov)) or an equivalent maintained PROV library for JavaScript or TypeScript. Never hand-write PROV-N, PROV-JSON or PROV-O serialisers or a graph model. First used in #106: `scripts/truth/write_prov.py` writes a guide's PROV-JSON with the Python `prov` package (pinned in `scripts/truth/requirements.txt`; a build-time script, so the app and CI need no Python). No JavaScript PROV library was found, so the TypeScript side does not write PROV.
- **The stored records stay the source of truth.** PROV is a projection built from them, not a new store or a second write path. Keep ids stable (the record `id`, one `plantdash:` namespace) and put the record kind in `prov:type`, so metrics can be computed from the PROV document later.

### Where Plant Dashboard already tracks history, and the PROV mapping

| Plant Dashboard record | PROV | Notes |
|---|---|---|
| `Garden`, `Area`, `Plant`, `Supply`, `SoilTest`, `CustomPlantGuide` (all `StoredRecord`: `id`, `createdAt`, `updatedAt`, `deletedAt`) | **Entity** | Each edit is a new state, but only the latest is kept, so there is no `wasDerivedFrom` chain. A tombstone (`deletedAt`) is an invalidation (`wasInvalidatedBy`). |
| `Task` | **Entity** (a planned activity) | Open Task = care that has not happened. `logEntryId` links the Task to the Log Entry that closed it (`wasGeneratedBy`). Skip and cancel are recorded only as `status`. |
| `LogEntry` (`kind`, `date`, `plantId`, `taskId`, `supplyId`) | **Activity** (instant, on `date`) | The care that actually happened: `used` the Plant and, for feeding, the Supply. `source: 'rain'` marks one the app wrote, not a person. |
| Built-in Plant Guide file (`src/data/guides/<slug>.yaml`) | **Entity** | `sources[]` are the entities it `wasDerivedFrom`; `revision` and `revisedOn` plus git history are its revision chain. A retired guide is a tombstone file. |
| Guide `reviews.<section>` stamp (`by`, `on`, `revision`) | **Activity** (review) | `wasAssociatedWith` the person named in `by`; `used` the guide section at that `revision` and at least two sources (the build enforces it). |
| Import and merge (`src/db/merge.ts`, `src/backup/import.ts`) | **Activity** | `used` the device snapshot and the file; generated the merged records. Its repairs (cancel a duplicate open Task, soft-delete a duplicate Log Entry, clear a broken parent link) are app actions with no record of why. |
| The owner | **Agent** (person) | One user per Garden today. Not stored on any record. |
| The app (planners: `planCountRain`, Task creation, merge repairs) | **Agent** (software) | Acts on behalf of the owner. Only `LogEntry.source: 'rain'` says the app did it. |
| Google Drive sync file, a sync run, the Worker | The file: **entity**. A run: **activity**. A device, the Worker, Google: **agents** | Built (#84, `docs/drive-sync.md`). The file `wasGeneratedBy` a sync run that `used` the previous version and the device's records, `wasAssociatedWith` the device named in the file header (`deviceId`, `exportedAt`). The Worker (software service) acts on behalf of the owner when it renews Google's access, and keeps a grant, never a Garden. |
| USDA PLANTS, Wikidata, university extension pages, Wikipedia | **Agent** or **entity** (source documents) | Named in a guide's `sources[]`. See ADR 0002. |

Known gaps (raise each as an issue before building on it):

- **No actor on any record.** There is only `updatedAt`. Nothing says which device or person (or the app) made a change, so there is no `wasAssociatedWith`. The sync file's header names the device that wrote the file, but not which device wrote each record in it.
- **No revision history for user data.** An edit overwrites; tombstones keep a delete but not who or why.
- **Merge repairs are unattributed.** They rewrite records with `updatedAt = now` and leave no trace that the app, not the user, did it.
- **A guide's `sources[]` is per guide, not per claim.** You cannot tell which source gave `minTempF` or a feeding amount.
- **`Plant`, `CustomPlantGuide` and `SoilTest` are still bare `StoredRecord` stubs** in `src/db/records.ts` (issue #41, each slice adds its fields). A Custom Plant Guide copied from a built-in one does not yet record what it was copied from.
- **`Garden.hardinessZone` has no origin.** See below.

## Truth discovery

Our second data standard is **truth discovery**, TruthFinder-style (Yin, Han and Yu, KDD 2007). When sources disagree about one fact, it learns how reliable each source is and weighs their claims by that: source trust and value confidence are worked out together, in rounds, from **agreement between sources** (similar values support each other). The paper scores a source as a whole; keeping trust per source **and per field** (a source can be better on zones than on feeding amounts) is our extension of it. Rules that hold whenever it applies:

- **A person's own entry is never a vote.** The owner's edit, and a reviewer's stamp or override on a guide section, are decisions, not claims. They always win, a lookup never overwrites them, and they are never fed back into trust. Trust comes from the sources agreeing with each other, not from how often a person kept or overrode one.
- **It needs at least two sources claiming the same field.** With one source there is nothing to agree with and nothing to learn.
- **Keep every claim with its source**, so "where did this come from" can say why a value won.
- **A close contest is disputed, not decided.** Show the alternatives with their sources. Picking one is a person's edit.
- **Seed trust from a stated order**, so behaviour does not change until there is evidence.

It applies wherever the same fact comes from more than one source. Here that is a handful of places, and in most of them a person, not a score, is meant to decide. Say which, do not add a scorer unasked.

| Same fact, several sources | Today | Where truth discovery fits |
|---|---|---|
| **Plant Guide facts** (zones, soil pH, `minTempF`, feeding amounts, companions) from USDA, Wikidata, extension pages, Wikipedia | A person drafts from the sources and stamps a section after comparing at least two. Feeding amounts show only once stamped (ADR 0002). | The strongest case. Conflicts between sources are settled by hand and the disagreement is not recorded. Once guides record a source per claim, trust per source and field can be learned from how often each source agrees with the others, and shown to the reviewer next to the claims. The reviewer's stamp is a decision, not a vote, and the score never replaces it. Guides are few and curated, so there is little to learn from yet. |
| **Hardiness Zone** for a Garden: entered by the owner, inferred from a state (`inferZoneFromState`), or looked up from a ZIP (`lookupZoneFromZip`, host still unverified) | One value is stored, with no record of which source gave it. | Small and real. The owner's entry is not a claim: it always wins. That leaves two lookups, too few to learn trust from, so a fixed order (ZIP over state) is enough. Record the origin of the stored value. |
| **The same record on two devices** (import merge now, Drive sync later) | Last writer wins on `updatedAt` (ADR 0001). | It does not fit. The sources are copies of one person's records on their devices, not independent witnesses, so agreement between them says nothing about reliability. The real gap is clock skew, since `updatedAt` is a device clock. Do not build truth discovery here. |
| **Care that happened: a person's Log Entry vs rain** | `source: 'rain'` marks app-written entries. A person's entry for the same Task is not a vote and wins. | No conflict to resolve. Weather and zone services are still undecided (issue #14, `.scratch/plant-dashboard-v1/`). If forecast or sensor data ever drives suggestions, that is when sources can disagree. |
| **Supply stock**: the stored `quantity` vs the Log Entries that drew it down | One stored counter, written by the same commands. Shortfall records what the Shed lacked. | Not a conflict today. If a purchase or an import can also set the count, revisit. |

Keep it honest: with one user and curated data, most "conflicts" are a person choosing. Build truth discovery only when a PR pulls the same fact from more than one source *by code*, or records several claims for one guide field.

- **Keep claims apart from the chosen value** (source, field, value, retrieved-at), so a choice can be re-run when trust changes. A claim is an entity and its source an agent, `wasAttributedTo` it (see Provenance above).
- **Built in #106 for guide facts, with no library.** The `truthdiscovery` package on PyPI is ruled out: its last release (1.0.4) is from March 2023 and it pins exact old versions of its dependencies (Flask 2.2.3, numpy 1.24.2, scipy 1.10.1, matplotlib 3.7.1 and more). `src/guides/truth/discover.ts` is a small tested TypeScript function over the claim records, run offline by `npm run truth` (never in the app). It follows the method the owner decided on #106, a CRH-style loop (Li et al., SIGMOD 2014) with a prior per source (tier times region fit) and shrinkage so a source with few claims stays near its prior, not TruthFinder's iteration, and it is tested against hand-worked cases rather than the TruthFinder paper's example. Copies are declared by hand, not detected. See `docs/plant-guides.md`.

## API, MCP server and agent integration

The household's standard for all its apps (decided in `crow50/libraryassembler`, ADR 0009, in open [PR #71](https://github.com/crow50/libraryassembler/pull/71) until it merges): a versioned JSON API, an MCP server on the same code, and documentation written for agents. It applies here. **Plant Dashboard has no server that holds a person's data**: a Garden lives in IndexedDB on the device (ADR 0001), so there is no API or MCP server for Gardens to build today, and that is a gap to state, not to fill with a fake one. What does exist is a **public, read-only API and MCP server for the built-in Plant Guides** (issue #282, `docs/for-agents.md`): reference data with nothing about any person, on the site's own Worker. Agent access to a person's own Garden is issue #281 and waits on Drive sync being live.

- **What an agent can use now:** the backup file (`src/backup/file.ts`, validated by `src/backup/schemas.ts`) is the one machine-readable interface to a Garden. Keep its schema versioned and documented; do not add a second export format.
- **Guides API and MCP (#282):** one table, `src/agent/spec.ts`, makes the JSON routes, the MCP tools, the OpenAPI document and the "For agents" page; change that table and the service (`src/agent/service.ts`), nothing else holds logic. A field added to the guide schema must reach the API or be left out on purpose (a test fails until it does). Feeding amounts stay withheld until reviewed (ADR 0002) and toxicity keeps the app's words.
- **When a server or sync exists** (Drive sync, ADR 0001, or anything that stores Gardens off the device), raise an issue first, then follow ADR 0009 (read it in that PR): one service layer with thin fronts (pages, API, MCP), an API under `/api/v1` with reason codes and cursor paging, per-owner API keys shown once and stored hashed (never the session cookie), MCP tools shaped around tasks and without destructive actions, and a "For agents" page built from the OpenAPI document and the tool list.
- **Provenance still applies to agents:** an API key's label is a software **agent** that `actedOnBehalfOf` the owner (PROV-DM), and the key's id is stored, never the key.
- **Definition of done, once an API exists:** a feature is not finished until its API endpoint and a test for it exist.
- **No language model calls from the app itself** without a decision recorded as an ADR (cost, privacy and provenance questions, as in ADR 0009).

