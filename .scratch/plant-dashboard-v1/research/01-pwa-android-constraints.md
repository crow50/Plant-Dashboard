# PWA and Android constraints

Ticket: [01-pwa-android-constraints](../issues/01-pwa-android-constraints.md)
Researched: 2026-12-02

## Question

What does it take for this Vite/React app to be an installable, offline-capable PWA on Android Chrome, hosted free? Cover installability requirements, service-worker approach (vite-plugin-pwa), whether IndexedDB data can be protected from eviction (`storage.persist`), and what free static hosting (Cloudflare Pages free tier or alternatives) allows.

## Short answer

- Installable on Android Chrome needs: HTTPS, a linked web app manifest (name, 192px and 512px icons, `start_url`, `display`), and no `prefer_related_applications: true`. A service worker is not a documented requirement, but is needed for offline.
- `vite-plugin-pwa` (current 2.0.0, supports Vite 8, needs Node >= 20.19) generates the manifest, the service worker (Workbox `generateSW`) and the registration code from a few lines of `vite.config.ts`.
- `navigator.storage.persist()` exists and covers IndexedDB. In Chrome there is no prompt: it is auto-granted or silently denied from heuristics (site engagement, installed or bookmarked, notification permission). Installing the PWA is a documented input, so install first, then request, then check `persisted()`.
- Cloudflare Pages Free comfortably fits a small static SPA (static requests free and unlimited, 20,000 files, 25 MiB per file, SPA fallback to `index.html`). Caveat: Cloudflare now steers new Git-connected projects to Workers Builds / Workers static assets. GitHub Pages is a solid alternative.
- Even with persistence, IndexedDB is per-browser local data. Persistence protects against browser eviction, not against the user clearing site data or uninstalling. That is the argument for the Drive sync work in ticket 02.

## 1. Installability on Android Chrome

Source: MDN, [Making PWAs installable](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) (read via the MDN content repo, `mdn/content`, `making_pwas_installable/index.md`).

Chromium browsers (Chrome, Samsung Internet, Edge) require the manifest to include:

- `name` or `short_name`
- `icons` containing a 192px and a 512px icon
- `start_url`
- `display` and/or `display_override`
- `prefer_related_applications` either `false` or absent

Other requirements:

- The page must be served over `https` (or localhost / 127.0.0.1 for development).
- The manifest is linked with `<link rel="manifest">`, and "every page must reference the manifest" if the app has more than one page. For a SPA with one `index.html` this is satisfied once.
- A service worker is described as "not a requirement for a PWA to be installable", though many PWAs use one for offline.

Android specifics (MDN, same page, and web.dev [Installation](https://web.dev/learn/pwa/installation), read via `GoogleChrome/web.dev` repo `learn/pwa/installation/index.md`):

- Chrome on Android with Google Mobile Services installs a PWA as a WebAPK. It gets a real launcher entry, app switcher entry and entry in system settings. Chrome falls back to a browser-badged shortcut if the minting service is unavailable or the PWA does not meet the installation requirements.
- An install prompt can be customised with `beforeinstallprompt` (call `preventDefault()`, keep the event, call `prompt()` from your own button). Supplying `description` and `screenshots` in the manifest shows richer install UI on Android only.
- Chrome on Android also lets a user install any site as an app regardless of manifest, but the manifest is what makes Chrome actively promote installation.
- web.dev notes that the installability check "can take several seconds", so installability may not be available immediately after load.

`vite-plugin-pwa` adds its own checklist ([PWA Minimal Requirements](https://vite-pwa-org.netlify.app/guide/pwa-minimal-requirements), read from `vite-pwa/docs` repo `guide/pwa-minimal-requirements.md`). This is plugin guidance aimed at Lighthouse, stricter than Chrome's installability rule:

- `index.html` head: viewport meta, title, description, favicon, `apple-touch-icon`, `theme-color` meta.
- Manifest: name, short_name, description, `theme_color` (matching the meta tag), 192x192 and 512x512 icons; a separate `maskable` icon is recommended.
- Host must serve `manifest.webmanifest` as `application/manifest+json` and redirect HTTP to HTTPS.
- Recommends `@vite-pwa/assets-generator` or PWABuilder to generate icons.

Not verified (could not reach the page): the exact current Chrome-specific criteria on web.dev/Chrome developers ("Installation criteria"), including whether Chrome on Android still requires a service worker with a `fetch` handler. web.dev, developer.chrome.com and developer.mozilla.org were blocked from this environment's network. The MDN source was read through the `mdn/content` GitHub repo instead, and says a service worker is not required. For safety, the plan should include a service worker with a fetch handler anyway (needed for offline), and the final check should be a real install on the owner's phone.

## 2. Service worker approach: vite-plugin-pwa

Sources: `vite-pwa/docs` repo (rendered at [vite-pwa-org.netlify.app](https://vite-pwa-org.netlify.app/guide/)): `guide/index.md`, `guide/service-worker-strategies-and-behaviors.md`, `guide/auto-update.md`, `guide/register-service-worker.md`, `guide/faq.md`, `guide/development.md`. Version and peer dependencies from the npm registry package metadata, [vite-plugin-pwa@2.0.0](https://registry.npmjs.org/vite-plugin-pwa/latest).

Compatibility with this repo (`vite ^8.0.10`, React 19, `BrowserRouter` in `src/main.tsx`):

- vite-plugin-pwa 2.0.0 peer-depends on `vite ^3.1.0 || ... || ^8.0.0`, `workbox-build ^7.4.1`, `workbox-window ^7.4.1`; engines `node >=20.19.0`. So it is compatible with Vite 8, subject to the Node version used for the Cloudflare/CI build being >= 20.19.

What it does:

- Generates the web app manifest and injects it into the entry point.
- Generates the service worker with `workbox-build`, and generates or injects registration code.
- Minimal config from the docs:

```ts
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  plugins: [VitePWA({ registerType: 'autoUpdate' })]
})
```

Strategy choice (`strategies`): `generateSW` (default; plugin writes the service worker) or `injectManifest` (you write the service worker, plugin injects the precache manifest). For a precache-the-app-shell offline app, `generateSW` is the documented default and sufficient.

Update behaviour (`registerType`): `prompt` (default) or `autoUpdate`.

- `autoUpdate` forces `workbox.clientsClaim` and `workbox.skipWaiting` to `true`. The docs warn that "the user can lose data in any browser windows/tabs in which the application is open and is filling in a form", recommend `prompt` if the app has forms, and say changing from `autoUpdate` to `prompt` after going to production "can be a pain". So this choice must be made before first release. This app has forms (plant and feeding entry), so `prompt` is the documented recommendation.
- The page only reloads automatically if you import `virtual:pwa-register` and call `registerSW({ immediate: true })`; otherwise old tabs stay on the old service worker.
- `onOfflineReady` callback is the hook for a "ready to work offline" message.

Registration (`injectRegister`): default `auto` (does nothing or uses `script` mode depending on whether you import the plugin's virtual modules). Importing `virtual:pwa-register` registers the worker for you.

Gotchas from the docs:

- Precache skips files over `maximumFileSizeToCacheInBytes` (default 2 MiB); large data files (e.g. a plant dataset JSON) would be silently missing from offline unless this is raised or the data is cached another way.
- Third-party resources (CDN fonts, CSS) are not precached; they need `runtimeCaching` entries, with `crossorigin="anonymous"`, or must be self-hosted to work offline. This also applies to any external API call (weather etc.): those will fail offline unless handled in app code.
- Development: SW is off in `vite dev` unless `devOptions.enabled: true`; test offline and install behaviour against `vite build` + `vite preview` or the deployed HTTPS site.
- Default `navigateFallbackAllowlist` in dev is `[/^\/$/]`; this is a dev-mode note, not a production statement.

Not verified: that `generateSW` defaults to `navigateFallback: 'index.html'` in production builds for this plugin version (this is documented behaviour in Workbox / vite-plugin-pwa from memory, but I could not read it in a fetched source). Needed so that `BrowserRouter` deep links like `/plants/42` open offline. Verify in the generated `sw.js` after the first build, or set `workbox.navigateFallback: 'index.html'` explicitly.

## 3. Protecting IndexedDB from eviction: `storage.persist()`

Sources: MDN [Storage quotas and eviction criteria](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) and [StorageManager.persist()](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/persist) (both from `mdn/content`); web.dev [Persistent storage](https://web.dev/articles/persistent-storage) and [Storage for the web](https://web.dev/articles/storage-for-the-web) (read from `GoogleChrome/web.dev` repo, `blog/persistent-storage` and `blog/storage-for-the-web`); the WHATWG [Storage Standard](https://storage.spec.whatwg.org/) (`whatwg/storage` `storage.bs`).

Default behaviour:

- Origin data (IndexedDB, Cache API, localStorage, OPFS, service workers) is "best-effort" by default: it lasts while the origin is under quota, the device has space, and the user does not delete it.
- Under storage pressure, browsers evict least-recently-used origins first, and eviction is all-or-nothing per origin (IndexedDB and Cache are deleted together). Origins granted persistence are skipped.
- Chrome team research (cited by both MDN and web.dev): data "is very rarely cleared automatically by Chrome"; regular visitors have little chance of eviction, and manual clearing by the user is far more common.
- Chrome origin quota: up to 60% of total disk per origin (Chrome may use up to 80% in total). A quota is nowhere near a concern for this app's data volume. Writes over quota throw `QuotaExceededError`, which should be caught.

`persist()`:

- `navigator.storage.persist()` returns a Promise<boolean>. Not available in Web Workers. `navigator.storage.persisted()` checks the current state.
- In Chrome and other Chromium browsers there is no prompt; the request is auto-granted or silently denied from "important site" heuristics. web.dev lists them: level of site engagement, whether the site has been installed or bookmarked, and whether notifications permission is granted. A denied request can be repeated later and is re-evaluated by the same heuristics.
- web.dev advises calling it at the point of saving critical data, ideally from a user gesture, not on page load.
- Once granted, protected storage includes IndexedDB, Cache API, localStorage, cookies, service workers and OPFS. Data is then only removed by the user via site settings.
- There is no programmatic way to revoke persistence.

Implications for this app:

- Request `persist()` after the PWA is installed and after the user has saved something (the "installed" heuristic is the strongest lever we control), log or surface the boolean, and show a quiet status in settings. Do not assume it will be granted.
- Persistence does not protect against the user choosing "Clear data" in Android Chrome site settings, uninstalling the WebAPK and clearing data, or switching phones. MDN/web.dev both state the data is only deleted by user action once persistent. web.dev also notes that deleting a PWA icon "may not clear the storage" but removal behaviour differs per OS/browser combination.
- web.dev frames persistence as for data "not backed up to the cloud". That matches the plan to sync with Drive (ticket 02): treat IndexedDB as a local cache of record that can be lost, and make export/sync the real backup.

Not verified: Chromium's exact source-level heuristic for granting durable storage (the Chromium source file was not reachable at the paths tried), and whether Android Chrome's WebAPK-installed state counts the same as desktop "installed". web.dev's list says "installed or bookmarked" without separating platforms. Test `persisted()` on the owner's phone.

## 4. Free static hosting

### Cloudflare Pages (Free plan)

Sources: Cloudflare docs, read via `cloudflare/cloudflare-docs` repo: [Limits](https://developers.cloudflare.com/pages/platform/limits/) (`pages/platform/limits.mdx`), [Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/) (`serving-pages.mdx`), [Pricing](https://developers.cloudflare.com/pages/functions/pricing/) (`pages/functions/pricing.mdx`), [Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/), [React guide](https://developers.cloudflare.com/pages/framework-guides/deploy-a-react-site/).

- Static asset requests are "free and unlimited" on both free and paid plans. Only Pages Functions requests count against Workers quotas (100,000 per day on Free); a static SPA uses none.
- Builds: 500 per month on Free, 1 concurrent, 20 minute timeout.
- Files: up to 20,000 files per site on Free; max 25 MiB per single asset.
- Custom domains: 100 per project on Free (not needed; a `*.pages.dev` URL is HTTPS already). Projects per account: 100.
- SPA support: if no static asset or custom `404.html` matches, Pages falls back to root `index.html`, so `BrowserRouter` deep links work. A top-level `404.html` disables this fallback; do not add one.
- Caching: Pages sends `Cache-Control: public, max-age=0, must-revalidate` plus an `Etag` for cacheable assets, so the HTTP cache will not pin a stale `sw.js`; the docs advise against custom caching rules for most sites. Gzip/Brotli are served automatically. A `_headers` file (max 100 rules) can set headers such as the manifest `Content-Type` if needed.
- Deployments retained 30 days (100 most recent plus production always kept).
- Direction of travel: the Pages Git-integration page now says "For new Git-connected web applications, use Workers Builds" (Workers static assets), and the React guide for Pages points at the Workers React + Vite guide, with a Pages-to-Workers migration guide. Pages still works for existing and new projects as documented, but a new project should check whether Workers static assets with the free Workers plan is the better target. Not verified: Workers static-assets free-tier terms and its SPA fallback setting (not read).
- Not verified: Cloudflare's stated bandwidth terms beyond "static requests free and unlimited"; no explicit bandwidth cap was found in the pages read.

### GitHub Pages (alternative)

Source: GitHub Docs, [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) (read from `github/docs` repo).

- Published site max 1 GB; repo recommended 1 GB; soft bandwidth limit 100 GB per month; soft 10 builds per hour (not applicable when building via a custom GitHub Actions workflow); deployment timeout 10 minutes.
- Not for commercial or SaaS use; a personal plant dashboard is fine.
- Gotchas to confirm if chosen: no server-side SPA fallback is described in the page read (typical workaround is a copied `404.html`, or HashRouter), and the site may be served under a `/<repo>/` sub-path, which requires Vite `base` and manifest `scope`/`start_url` to match. Not verified from a first-party source in this research.

### Others

Netlify, Firebase Hosting, Vercel and GitLab Pages were not researched (documentation not fetched). Not verified; no claims made.

## 5. Open points and risks for the plan

1. Chrome's current installability criteria (service worker / fetch-handler requirement) not verified from web.dev or Chrome docs; MDN says no service worker is required. Decide by testing on the owner's phone.
2. `registerType`: `prompt` is recommended by vite-plugin-pwa for apps with forms; switching later is painful. Decide before first release (candidate decision for ticket 11).
3. Offline `BrowserRouter` deep links depend on `navigateFallback`; verify in the generated `sw.js`.
4. Precache size limit (2 MiB default) matters if a bundled plant dataset is large.
5. External API calls (weather/zone services, tickets 04 and 14) and CDN assets will not work offline unless cached at runtime or self-hosted.
6. `persist()` is heuristic in Chrome; build the app so it works if the answer is `false` and keep Drive sync/export as the real backup.
7. Hosting choice: Cloudflare Pages Free is sufficient for a static SPA, but check Workers static assets since Cloudflare is steering new projects there; GitHub Pages is a viable free fallback.

## Access note

web.dev, developer.chrome.com, developer.mozilla.org, developers.cloudflare.com, vite-pwa-org.netlify.app and api.github.com were not reachable from this environment (network allowlist). Content above was read from the same official sources' public GitHub repositories (`mdn/content`, `GoogleChrome/web.dev`, `cloudflare/cloudflare-docs`, `vite-pwa/docs`, `github/docs`, `whatwg/storage`) via raw.githubusercontent.com, plus the npm registry for package metadata. Those repos' `main`/`production` branches were current as of 2026-12-02. Page URLs above are the corresponding published pages and were not themselves opened.
