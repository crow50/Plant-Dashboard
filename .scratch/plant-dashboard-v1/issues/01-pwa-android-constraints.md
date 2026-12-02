# PWA and Android constraints

Type: research
Status: resolved
Blocked by: none

## Question

What does it take for this Vite/React app to be an installable, offline-capable PWA on Android Chrome, hosted free? Cover installability requirements, service-worker approach (e.g. vite-plugin-pwa), whether IndexedDB data can be protected from eviction (storage.persist), and what free static hosting (Cloudflare Pages free tier or alternatives) allows. Write findings to research/01-pwa-android-constraints.md.

## Answer

Findings: [research/01-pwa-android-constraints.md](../research/01-pwa-android-constraints.md). Caveat: the official doc sites were blocked, so the researcher read the same content from the docs' GitHub repos and npm metadata; the note lists each unverified point.

- **Installable on Android Chrome**: HTTPS, a linked manifest with a name, 192px and 512px icons, start_url and display. A service worker is not a documented install requirement but is needed for offline. It installs as a WebAPK.
- **Service worker**: vite-plugin-pwa 2.0.0 supports Vite 8 (needs Node 20.19 or newer). Its docs recommend the "prompt" update mode for apps with forms and warn that switching from auto-update later is painful, so decide before first release. Unverified: whether deep links (BrowserRouter) fall back to index.html; check the generated service worker.
- **Storage**: `navigator.storage.persist()` covers IndexedDB, but Chrome decides from heuristics with no prompt, and nothing protects against you clearing site data or uninstalling. Drive sync or the export file remains the real backup. Unverified: how WebAPK installs count; test `persisted()` on the phone.
- **Hosting**: Cloudflare Pages Free fits a static SPA (unlimited static requests, SPA fallback to index.html). Cloudflare now steers new Git-connected projects to Workers Builds / static assets, and the Workers free-tier terms were not read. GitHub Pages is a viable fallback. Netlify, Firebase and Vercel were not researched.
