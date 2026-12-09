# External services the app already calls

Type: research
Status: resolved
Blocked by: none

## Question

The app already calls Nominatim (geocoding from a browser, with a custom User-Agent header), Open-Meteo (weather), and a ZIP-to-Hardiness-Zone lookup (see src/utils/zoneUtils.ts). For a deployed single-user PWA, what are each service's usage terms, rate limits and reliability risks, and what are sound alternatives? Write findings to research/04-external-services.md.

## Answer

Findings: [research/04-external-services.md](../research/04-external-services.md). Caveat: most primary hosts were blocked, nothing was tested live. Each claim is tagged verified-from-source, verified-from-search, or UNVERIFIED, and the note ends with a 5-step live-test checklist.

- **Rate limits** are not a risk for one user (Nominatim 1 request/second; Open-Meteo free tier well under its daily cap).
- **Open-Meteo** is free for non-commercial use only and requires a visible attribution link. The app shows none today. The out-of-scope affiliate idea would likely count as commercial (the researcher's inference).
- **Nominatim call has a browser bug**: Chrome silently drops a `User-Agent` header set in `fetch`, and browsers that honour it send a CORS preflight that Nominatim may not answer (unverified). The geocoded coordinates are also never saved to the profile (confirmed in `AppContext.tsx`), so it is called on every launch, against Nominatim's caching rule.
- **Zone lookup host**: `src/utils/zoneUtils.ts` calls `phzmapi.com` (confirmed), while the service's own README and homepage say `phzmapi.org`. Whether `.com` is the same service is unverified, and the code's `catch { return null }` would hide a dead host. The service also returns coordinates for a ZIP, so one call could replace Nominatim for setup. It has no SLA, covers only some ZIPs, and uses the 2023 zone map.
- **Suggested shape for ticket 14**: look up zone and coordinates once, store them on the profile with a manual fallback, fix the host, persist the last forecast and show it as stale, and add the Open-Meteo attribution. Bundling ZIP data needs a licence check first.
