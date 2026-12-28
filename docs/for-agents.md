# The guides API and MCP server

A public, read-only API and an MCP server for the Plant Guides (issue #282, standard: ADR 0009 in `crow50/libraryassembler`). Anyone, or any
agent, can look a plant up. There is no sign-in and no personal data, because the guides are reference data. The page for readers is
`/for-agents` in the app; this one is for whoever maintains it.

## What it is

| | |
|---|---|
| JSON API | `GET /api/v1` (versions), `/api/v1/guides` (search, cursor paging), `/api/v1/guides/{id}` and `/care`, `/companions`, `/toxicity`, `/sources`, `/api/v1/openapi.json` |
| MCP server | `POST /mcp`, streamable HTTP, stateless (no session, no event stream), on the official `@modelcontextprotocol/sdk`, pinned. Tools: `search_guides`, `get_guide_care`, `get_guide_companions`, `get_guide_toxicity`, `get_guide_sources`. All read-only. |
| "For agents" page | `/for-agents`, made from the same table |
| The version | The API version (`1`), the app's version and the guides' `dataVersion` (a hash that changes when any guide does), in `GET /api/v1`, in `X-API-Version` and `X-App-Version` headers, and in the MCP server's name, version and instructions |

## How it is built

```
src/agent/service.ts   one service layer: search, care, companions, toxicity, sources. Pure functions. No logic anywhere else.
src/agent/schemas.ts   what each answer looks like (zod). The OpenAPI document is made from these, and tests check real answers against them.
src/agent/spec.ts      the one table of operations: path, MCP tool name, description, arguments, answer. Everything else is made from it.
src/worker/guides/     thin fronts: rest.ts (JSON), mcp.ts (MCP), data.ts (loads the guides), index.ts (which requests are ours)
src/guides/toxicityText.ts   the toxicity wording, shared with the app's guide page, so they cannot differ
scripts/plantGuidesPlugin.ts writes dist/agent/guides.json at build: the same checked guides the app bundles, one file
```

The Worker reads `agent/guides.json` through its own static assets binding and keeps it for the life of that copy of the Worker. Nothing is
fetched from anywhere else, and nothing is stored.

**To add or change something, change the table (`spec.ts`) and the service.** The JSON route, the MCP tool, the OpenAPI document and the
page follow, and tests fail if they do not: every documented path is answered and every answered path is documented, every real answer
parses against its schema (for all guides), the MCP tools equal the table, and a new field in the guide schema fails a test until the API
shows it or says why not.

## Rules it keeps

- **Feeding amounts are withheld until a person has reviewed the feeding section** (ADR 0002). The answer says `amountsWithheld` and why.
  Today's drafts have no amounts, so the rule is tried in tests with a guide that has amounts and no review.
- **Toxicity uses the app's own words**, from one function; never "safe" or "non-toxic", always the reminder to confirm which plant it is (#128).
- **Every answer says what a person has reviewed**, and carries the guide's revision and sources (its provenance, PROV-DM: the guide is the
  entity, its `reviews` the review activities by a named person, its `sources` what it `wasDerivedFrom`). Nothing is recorded about the caller.
- **Read-only.** No write route, no write tool, no destructive tool. `GET` and `HEAD` only on the API, `POST` only on `/mcp`.
- **Errors have a reason code** from a closed list (`guide_not_found`, `invalid_parameter`, `invalid_cursor`, `unknown_route`,
  `method_not_allowed`, `request_too_large`, `invalid_request`, `data_unavailable`). A parameter a route does not take is refused, so a
  typo does not quietly return everything.
- **No language model is called** by the app (ADR 0009).

## Limits and safety

- A request to `/mcp` is at most 16 KiB. A search is at most 100 characters and 50 results a page. A cursor made from other guides is refused.
- Responses cache publicly (`max-age=300`, `s-maxage=3600`, `ETag` = the data version, `304` on a match), so Cloudflare answers most of them.
- Open to browsers from any origin (CORS `*`) for reading. Nothing is sent with credentials, and there is nothing private to protect.
- **There is no rate limit in the code.** If it is ever abused, add a Cloudflare rate limiting rule on `/api/v1/*` and `/mcp` in the dashboard.
- The service worker must not answer `/api/*` or `/mcp` with the app, so a link opened in a browser shows the data: `vite.config.ts`, and
  `scripts/check-sw.mjs` fails the build without it.

## Checking it

- `npm test`: the service, both fronts (the MCP one with the SDK's own client), the OpenAPI document, the page.
- `npm run build && npm run agent:e2e`: runs the repository's own `wrangler.jsonc` and the real build in workerd, and asks it the way an agent
  would (the API and the SDK's client).
- Connect a real client: `claude mcp add --transport http plant-guides https://plants.ernestbaker.me/mcp`.

## Not here

The Garden. An agent reading or writing a person's own plants and tasks needs sign-in and waits on Drive sync being live: #281. Guide pictures
(#279) can be added to the guide data and the answers when they exist.
