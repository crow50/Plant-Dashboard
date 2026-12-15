# Hosting and deploy

The app is a static site served by Cloudflare Workers static assets (worker `plant-dashboard`,
`wrangler.jsonc`), deployed by Cloudflare's Git integration. There is no API token or deploy step
in GitHub Actions.

- A push to `main` deploys production.
- A push to any other branch gets a preview URL, posted on its pull request.
- To roll back, open the worker's Deployments in the Cloudflare dashboard and pick an earlier one.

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
