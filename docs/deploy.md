# Hosting and deploy

The app is a static site served by Cloudflare Workers static assets (worker `plant-dashboard`,
`wrangler.jsonc`), deployed by Cloudflare's Git integration. There is no API token or deploy step
in GitHub Actions.

- A push to `main` deploys production.
- A push to any other branch gets a preview URL, posted on its pull request.
- To roll back, open the worker's Deployments in the Cloudflare dashboard and pick an earlier one.

## One path runs code

Everything is a static file except `/telemetry/*`, which `wrangler.jsonc` sends to the Worker in
`src/worker.ts` (opt-in error reports; [error-reporting.md](error-reporting.md)). `main` there is
what makes `npx wrangler deploy` ship a script as well as assets. The route does nothing until the
`GLITCHTIP_DSN` secret is set.

## Dashboard settings

These live in Cloudflare, not in the repository: production branch `main`, build command
`npm run build`, deploy command `npx wrangler deploy`. Node's version comes from `.nvmrc`.

## Keep

- **The address.** A Garden is stored under the site's origin, so moving the app (another worker
  name, a custom domain, Cloudflare Pages) leaves it behind at the old address. Settle the origin
  before real use, and before creating the Drive OAuth client (#84).
- **The SPA fallback** (`not_found_handling` in `wrangler.jsonc`). Never add a `404.html`.

Issue #47 planned Cloudflare Pages, with Workers static assets as the fallback. The project that
exists is a Workers one.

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

- **Drive sync (#84)** must add Google's sign-in and Drive origins to the CSP and change COOP to
  `same-origin-allow-popups`, or the sign-in popup cannot report back.
- **A custom domain** needs nothing changed here. Once it is permanent, consider HSTS `preload`.
- **COEP** is left off: the app needs no cross-origin isolation, and it would get in Google's way.
