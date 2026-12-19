## Agent skills

### Issue tracker

Issues live in GitHub Issues for `crow50/Plant-Dashboard` (use `gh api` REST in cloud sessions). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Phone testing

`npm run phone` walks the app on the shared Android test phone over wireless adb. Ask the other sessions before using it. See `docs/phone-testing.md`.

## Provenance

Our provenance standard is **W3C PROV-DM**. Use its vocabulary (entity, activity, agent, `used`, `wasGeneratedBy`, `wasAssociatedWith`, `wasDerivedFrom`, `wasAttributedTo`) wherever you describe or record who did what to what, including internal tracking such as handoffs, PR descriptions and issue notes. For your own work: the session is an activity, commits and files are entities, you are a software agent acting on behalf of the human.

- **Use the `prov` library** ([trungdong/prov](https://github.com/trungdong/prov)) or an equivalent maintained PROV library for JavaScript or TypeScript. Never hand-write PROV-N, PROV-JSON or PROV-O serialisers or a graph model. Nothing is installed yet: add it in the first PR that actually builds PROV output (and say so in that PR). Note `prov` is Python, so a TypeScript build would need a JS equivalent or a build-time script. Pick one then, not now.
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
| Google Drive sync file | **Agent** (software service) and **entity** | Not built yet (ADR 0001). When it is, the sync file is an entity and each device an agent. |
| USDA PLANTS, Wikidata, university extension pages, Wikipedia | **Agent** or **entity** (source documents) | Named in a guide's `sources[]`. See ADR 0002. |

Known gaps (raise each as an issue before building on it):

- **No actor on any record.** There is only `updatedAt`. Nothing says which device or person (or the app) made a change, so there is no `wasAssociatedWith`.
- **No revision history for user data.** An edit overwrites; tombstones keep a delete but not who or why.
- **Merge repairs are unattributed.** They rewrite records with `updatedAt = now` and leave no trace that the app, not the user, did it.
- **A guide's `sources[]` is per guide, not per claim.** You cannot tell which source gave `minTempF` or a feeding amount.
- **`Plant`, `CustomPlantGuide` and `SoilTest` are still bare `StoredRecord` stubs** in `src/db/records.ts` (issue #41, each slice adds its fields). A Custom Plant Guide copied from a built-in one does not yet record what it was copied from.
- **`Garden.hardinessZone` has no origin.** See below.

## Truth discovery

Our second data standard is **truth discovery**, as decided for the household in `crow50/libraryassembler` [ADR 0008](https://github.com/crow50/libraryassembler/blob/main/docs/adr/0008-truth-discovery-for-conflicting-metadata.md): when sources disagree about one fact, learn how far each source can be trusted **from how often it agrees with the other sources**, and weigh the claims by that. The algorithm is TruthFinder (Yin, Han and Yu, KDD 2007): source trustworthiness and value confidence are computed together, iteratively, and similar values support each other. It applies wherever the same fact comes from more than one source. Here that is a handful of places, and in most of them a person, not a score, is meant to decide. Say which, do not add a scorer unasked.

Rules that hold whenever it does apply:

- **A person's own edit is never a vote.** It always wins, a refresh or lookup never overwrites it, and it is never counted when learning trust. That covers a reviewer's stamp or override on a guide section as much as an owner's entry. Trust comes from the sources agreeing with each other, not from how often a person kept or overrode one.
- **Trust is per source and per field**, so a source can be trusted more for zones than for feeding amounts. Seed it from a stated order, so behaviour does not change until there is evidence.
- **Keep every claim with its source**, so "where did this come from" can say why a value won.
- **A close contest is disputed, not decided.** Show the alternatives with their sources. Picking one is a person's edit.

| Same fact, several sources | Today | Where truth discovery fits |
|---|---|---|
| **Plant Guide facts** (zones, soil pH, `minTempF`, feeding amounts, companions) from USDA, Wikidata, extension pages, Wikipedia | A person drafts from the sources and stamps a section after comparing at least two. Feeding amounts show only once stamped (ADR 0002). | The strongest case. Conflicts between sources are settled by hand and the disagreement is not recorded. Once guides record a source per claim, trust per source and per field, learned from how often the sources agree on the same claim, can rank claims and show the reviewer where sources disagree. The reviewer's stamp or override is not a vote and is never fed back into trust. It informs the human stamp and never replaces it. |
| **Hardiness Zone** for a Garden: entered by the owner, inferred from a state (`inferZoneFromState`), or looked up from a ZIP (`lookupZoneFromZip`, host still unverified) | One value is stored, with no record of which source gave it. | Small and real. Keep each lookup's claim and its source. The owner's own entry is not a vote: it wins, and a later lookup never overwrites it. |
| **The same record on two devices** (import merge now, Drive sync later) | Last writer wins on `updatedAt` (ADR 0001). | It does not fit. The sources are copies of one person's records on their devices, not independent witnesses, so agreement between them says nothing about reliability. The real gap is clock skew, since `updatedAt` is a device clock. Do not build truth discovery here. |
| **Care that happened: a person's Log Entry vs rain** | `source: 'rain'` marks app-written entries. A person's entry for the same Task is not a vote and wins. | No conflict to resolve. Weather and zone services are still undecided (issue #14, `.scratch/plant-dashboard-v1/`). If forecast or sensor data ever drives suggestions, that is when sources can disagree. |
| **Supply stock**: the stored `quantity` vs the Log Entries that drew it down | One stored counter, written by the same commands. Shortfall records what the Shed lacked. | Not a conflict today. If a purchase or an import can also set the count, revisit. |

Keep it honest: with one user and curated data, most "conflicts" are a person choosing. Build truth discovery only when a PR pulls the same fact from more than one source *by code*, or records several claims for one guide field. No library is chosen or installed. ADR 0008 rejected the Python `truthdiscovery` package (last release March 2023, pins old versions of its dependencies), and this app is TypeScript anyway, so write a small tested function over the PROV records above, checked against the TruthFinder paper's worked example, in the first PR that computes a trust score. A person's own entry or edit is never a vote and outranks any computed score.
