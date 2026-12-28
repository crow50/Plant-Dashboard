# Hosting and deploy

The app is a static site served by Cloudflare Workers static assets (worker `plant-dashboard`,
`wrangler.jsonc`), deployed by Cloudflare's Git integration. There is no API token or deploy step
in GitHub Actions.

- A push to `main` deploys production.
- A push to any other branch gets a preview URL, posted on its pull request.
- To roll back, open the worker's Deployments in the Cloudflare dashboard and pick an earlier one.

## Paths that run code

Everything is a static file except what `wrangler.jsonc` sends to the Worker in `src/worker.ts`. `main` there is what makes
`npx wrangler deploy` ship a script as well as assets.

- `/telemetry/*`: opt-in error reports ([error-reporting.md](error-reporting.md)). It does nothing until the `GLITCHTIP_DSN` secret is
  set.
- `/authorize`, `/auth/*`, `/oauth/*`, `/api/*`: the Google Drive sync sign-in (issue #84,
  [drive-sync.md](drive-sync.md)). It answers "Sync is not set up yet" until the `OAUTH_KV` namespace is in `wrangler.jsonc` and the
  secrets `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set.
- `/api/v1/*` and `/mcp`: the public, read-only guides API and MCP server (issue #282, [for-agents.md](for-agents.md)). It needs no
  setting or secret: the guides are in `agent/guides.json`, which the build writes next to the site. The guides handler claims only
  `/api/v1` and `/mcp`; the sign-in keeps the rest of `/api/`.
- The service worker must let all of these paths through to the network.

## Dashboard settings

These live in Cloudflare, not in the repository: production branch `main`, build command
`npm run build`, deploy command `npx wrangler deploy`. Node's version comes from `.nvmrc`.

## Keep

- **The address.** `https://plants.ernestbaker.me`, a custom domain on the worker, chosen before
  creating the Drive OAuth client (#84). A Garden is stored under the site's origin, so changing
  the address leaves it behind at the old one.
- **The old address**, `plant-dashboard.baker5792.workers.dev`, until the Garden has been moved
  (below). `workers_dev` in `wrangler.jsonc` keeps it on.
- **The SPA fallback** (`not_found_handling` in `wrangler.jsonc`). Never add a `404.html`.

Issue #47 planned Cloudflare Pages, with Workers static assets as the fallback. The project that
exists is a Workers one.

## Moving a Garden to the new address

The two addresses are separate apps to the phone, each with its own data.

1. In the old app: Settings, Export. Check the file is in Downloads.
2. In Chrome, open `https://plants.ernestbaker.me`. Under "I already have a Garden", import that
   file.
3. Check the Areas, Plants and Supplies are there, then install the new app from Settings.
4. Only then remove the old app. Until then, make changes in the new one only.

Settings kept on the device, such as whether error reports are on, are not in the file.

## Icons

`public/icon.svg` is the source. The PNG and ICO files beside it were made with
`@vite-pwa/assets-generator` (preset `minimal-2023`, background `#2d4a0f`); regenerate them after
changing the artwork.

## Security headers

`public/_headers` sets the headers for every response (issue #98): a strict CSP, `X-Frame-Options`,
`nosniff`, `Referrer-Policy: no-referrer`, a deny-by-default `Permissions-Policy` (location is
allowed for setup), HSTS, COOP and CORP. Trusted Types are switched on by a meta tag in
`index.html`, so they bind the page but not the service worker; `src/pwa/trustedTypes.ts` is the
only policy and lets through the service worker's URL alone. `npm run build` fails if a header
goes missing, and the `e2e` job checks them under `npm run preview`.

- **`Cache-Control: no-transform`** keeps Cloudflare from injecting its Web Analytics beacon and
  bot-detection script on the custom domain, which the CSP would only block. It also means Web
  Analytics cannot be added to this app that way.
- **Drive sync (#84)** must add Google's sign-in and Drive origins to the CSP and change COOP to
  `same-origin-allow-popups`, or the sign-in popup cannot report back.
- **A custom domain** needs nothing changed here. Once it is permanent, consider HSTS `preload`.
- **COEP** is left off: the app needs no cross-origin isolation, and it would get in Google's way.
