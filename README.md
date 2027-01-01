# Plant Dashboard

[![Live App](https://img.shields.io/badge/live-plants.ernestbaker.me-2ea44f)](https://plants.ernestbaker.me)
[![MCP Server](https://img.shields.io/badge/MCP-Streamable%20HTTP-blue)](https://plants.ernestbaker.me/mcp)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

A **local-first, phone-first PWA** for keeping track of everything you grow and care for—from an office potted plant to a food forest homestead. Backed by **129 source-verified Plant Guides** (Florida zone 9b first), **W3C PROV-DM provenance**, **offline-first IndexedDB storage**, and a **public read-only JSON API and MCP server**.

Open it in Chrome on your phone at **[plants.ernestbaker.me](https://plants.ernestbaker.me)**, add it to the home screen, and it works completely offline—no accounts, no analytics, and error reports are opt-in.

## What it does

* **A Garden of Areas and Plants.** Areas are the places things grow (a bed, a windowsill, a guild), nested one level, with permaculture zones. Plants live in Areas, and a Plant is something you have, never a catalogue entry.
* **Today.** Walk the Garden Area by Area and clear the day's care with a tap: water, feed, harvest, inspect. Skip, snooze, or undo a tap.
* **Care that follows the plant.** Each Plant's Tasks come from its guide and its Stage, are logged when done, and drive stock in the Shed.
* **The Shed.** Supplies with stock counts and N-P-K labels. Feeding suggestions name a fitting Supply, and never show an amount until a person has reviewed that guide's feeding section.
* **129 built-in Plant Guides** for Florida zone 9b first: care, pests and diseases, harvest, neighbours, toxicity, and every source. The Guides screen shows which sections a person has reviewed. You can also write Custom Plant Guides of your own.
* **Weather that matters.** Cold-night and rain alerts from Open-Meteo for your Garden's location (rounded to about 1 km). "Use my phone's location" finds your Hardiness Zone on the phone, with no position sent anywhere.
* **Your data is yours.** A Garden is kept on the device. Export and Import (with a merge) are in Settings. There are no accounts and no analytics; error reports are opt-in.
* **For agents.** The guides are also a public, read-only JSON API and MCP server: see [For agents](#for-agents).

## On the way

Google Drive sync (so a lost phone loses nothing, and another phone can have the Garden) is built and waiting on setup: `#84`. After that, see the open issues for photos of your plants (`#278`), pictures in the guides (`#279`), shared gardens (`#280`), and agent access to your own Garden (`#281`).

## How it is built

* **Local-first.** The Garden lives in IndexedDB on the device (`ADR 0001`). The pages read it and write to it through one store (`src/db`); nothing waits on a network.
* **Plant Guides are curated, bundled data**, not a live API (`ADR 0002`): one YAML file per guide in `src/data/guides/`, checked against a schema at build time. A drafting change never sets a review stamp, only a person does. See `docs/plant-guides.md`.
* **Stack.** React 19, TypeScript, Vite, Tailwind CSS 4, `idb`, `react-router`; a service worker from `vite-plugin-pwa` (updates apply when you tap Reload, so a half-filled form is never lost); tests with Vitest and Playwright.
* **Hosting.** Cloudflare Workers static assets at `plants.ernestbaker.me`, deployed by Cloudflare's Git integration on every push to `main`. A small Worker runs a few paths: opt-in error reports, the guides API and MCP server, and (when set up) the Drive sign-in. See `docs/deploy.md`.
* **Security.** Security headers are strict (a CSP with no inline script, Trusted Types, and more) and checked by the build.


src/
  db/ backup/ sync/     the store, Export and Import, the sync merge rules
  areas/ plants/ today/ screens, by what they are about
  supplies/ feeding/    the Shed and feeding suggestions
  guides/ data/guides/  the guide schema, checks and the 129 guide files
  agent/ worker/        the guides service layer, and the Worker
  pwa/ telemetry/ weather/ setup/
e2e/                    Playwright tests
scripts/                build plugins and checks
docs/                   ADRs and how-tos

Develop
Needs Node 22 (.nvmrc).
npm ci
npm run dev          # the app on http://localhost:5173 (no Worker: the guides API and sign-in are not served here)


| Command | What it does |
|---|---|
| npm test | Unit and component tests (Vitest), including every guide |
| npm run lint / npm run typecheck | ESLint (no warnings allowed) and TypeScript |
| npm run build | Typecheck, build, and checks that the service worker and security headers are right |
| npm run e2e | Browser tests (Playwright) against the built app: build first |
| npm run agent:e2e | Runs the real Worker and build in Cloudflare's runtime (workerd) and asks the guides API and MCP server as an agent would |
| npm run screenshots | A fixed set of phone and desktop pictures for a UI review (docs/screenshots.md) |
| npm run phone | Walks the app on the shared Android test phone (docs/phone-testing.md) |
| npm run truth | Offline: weighs the sources behind guide facts (issue #106, docs/plant-guides.md) |

CI runs lint, types, unit tests, the build, the browser tests, and a secret scan on every pull request (docs/ci.md).

## For agents

The built-in guides can be read by a program or an AI agent. It is public, read-only reference data: no sign-in, and nothing about any person or Garden.
 * MCP server (streamable HTTP, no session): https://plants.ernestbaker.me/mcp. In Claude Code: claude mcp add --transport http plant-guides https://plants.ernestbaker.me/mcp
 * JSON API: https://plants.ernestbaker.me/api/v1, with an OpenAPI document at /api/v1/openapi.json.
 * Docs: A page that says how to use them is at /for-agents in the app. For maintainers, see docs/for-agents.md.
Feeding amounts are withheld until a person has reviewed them, and toxicity is worded so that no plant is ever called safe.
Contributing & Maintainer Review
Contributions are welcome—especially Plant Guide verification, conflict resolution (docs/guides/crosscheck), and test coverage. Because drafting changes never set a review stamp automatically, every feeding amount, toxicity disclosure, and source citation requires human verification before shipping. Pull requests run automated linting, TypeScript checks, Vitest unit tests, Playwright E2E tests, strict CSP/header validation, and secret scanning in CI.

## Where to read more

| File / Link | Purpose |
|---|---|
| CONTEXT.md | The glossary: Garden, Plant, Plant Guide, Stage, and the rest. Use these words. |
| docs/adr/ | Architectural decisions and why |
| ROADMAP.md | The longer plan |
| CLAUDE.md | Maintainer & coding-agent conventions: provenance (W3C PROV-DM), truth discovery, API/MCP standards, and PR workflows |
| GitHub issues | The work, with the v1 map in #36 |

## License
Code is licensed under the MIT License. Plant Guide texts are written in our own words from named extension and reference sources, and each guide lists them.

---
