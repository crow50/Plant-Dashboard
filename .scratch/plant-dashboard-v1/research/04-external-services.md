# External services the app already calls

Ticket: [issues/04-external-services.md](../issues/04-external-services.md)
Researched: 2026-12-02. Scope: Nominatim, Open-Meteo, and the ZIP-to-Hardiness-Zone service called by `src/utils/zoneUtils.ts`, for a deployed single-user PWA (free hosting, one Android phone).

## Read this first: what could and could not be verified

The research session's network allowlist blocked most primary hosts (`operations.osmfoundation.org`, `open-meteo.com`, `phzmapi.org/.com`, `prism.oregonstate.edu`, `nominatim.openstreetmap.org`, `api.open-meteo.com`, MDN, USDA). Only GitHub raw content and the search tool were reachable. So:

| Marker | Meaning |
| --- | --- |
| **[V-src]** | Read directly from the owner's own source, hosted in the owner's GitHub repo (Open-Meteo website and API repos, the Frostline repo, the WHATWG Fetch spec, MDN content). |
| **[V-search]** | Taken from a search-tool summary of the owner's live page. The page itself was not read. Treat as likely accurate but re-read the live page before relying on exact wording. |
| **[UNVERIFIED]** | Could not be confirmed from any source. Do not build on it without a live test. |

Nothing here was tested against a live endpoint. No request was sent to Nominatim, Open-Meteo or the zone API.

## Summary of findings

1. **Single-user volume is far below every documented limit** (a few calls per day against 1 req/s for Nominatim, 10,000 calls/day for Open-Meteo). Rate limits are not the risk.
2. **The Nominatim call has a browser-correctness bug.** `fetch` with a `User-Agent` header does not do what the code intends (details in section 2). It is also called without caching, on every app open, because the geocoded coordinates are never saved.
3. **`zoneUtils.ts` calls `https://phzmapi.com/...`, but the service's own README, homepage and manifest all say `phzmapi.org`.** Whether `.com` resolves, redirects or is an unrelated domain is [UNVERIFIED]. This is the most urgent thing to test.
4. **The zone API also returns coordinates for the ZIP.** One call to it can replace the Nominatim call entirely for the ZIP flow.
5. **Open-Meteo requires visible attribution** ("Weather data by Open-Meteo.com") and is free only for non-commercial use. No attribution exists in the repo (grep of `src/`; no match for "open-meteo" outside the fetch URL). The map's out-of-scope "affiliate links" item would likely cross the commercial line if it ever ships (my inference from their examples, see 3).
6. **Every service is best-effort with no SLA.** The design should treat all three as optional, one-time or cached lookups with manual fallbacks.

## 1. What the code does today

Source: `src/context/AppContext.tsx` (`refreshWeather`), `src/utils/zoneUtils.ts`.

- `refreshWeather` runs on every app load where a profile exists and `state.weather` is null. Weather is deliberately stripped before saving to `localStorage` (`toSave = { ...state, weather: null }`), so **every launch re-fetches**.
- If `profile.lat`/`lon` are missing it calls Nominatim: `GET https://nominatim.openstreetmap.org/search?postalcode=<zip>&country=US&format=json&limit=1` with `headers: { 'User-Agent': 'PlantDashboard/1.0' }`. The resulting `finalLat`/`finalLon` are used for that call only and **not written back to the profile**. So if the profile never carries coordinates, every launch hits Nominatim again.
- There is no `res.ok` check on the Nominatim response (a 429/403 error body would be parsed as JSON and fail inside the `try`, silently skipping weather).
- Weather: `GET https://api.open-meteo.com/v1/forecast?...current=...(7 vars)&daily=...(4 vars)&forecast_days=7` with no key and no timeout. Failure is swallowed ("weather unavailable — non-fatal"), and no previous weather is kept, so an offline launch shows no weather.
- Zone: `lookupZoneFromZip` fetches `https://phzmapi.com/${zip}.json`, returns `null` on any failure, and reads only `data.zone`. `inferZoneFromState` is a hardcoded state-to-zone table with a default of `'6b'`.

## 2. Nominatim (geocoding)

### Usage terms

Policy: <https://operations.osmfoundation.org/policies/nominatim/> (page not readable from this session; items below are from a search summary of that page, **[V-search]**):

- **Rate:** "No heavy uses (an absolute maximum of 1 request per second)", applied per website/application, not per end user.
- **Identification:** "Provide a valid HTTP Referer or User-Agent identifying the application (stock User-Agents as set by http libraries will not do)."
- **Caching:** results must be cached on the client side; "Clients sending repeatedly the same query may be classified as faulty and blocked."
- **Auto-complete:** forbidden to implement client-side against the public API. Not relevant today (the app submits a ZIP once).
- **No continuity guarantee:** apps must be able to switch the service off at OSMF's request; the policy "may change without notice" and access may be withdrawn. (The search summary found no explicit "no warranty" wording.)
- Nominatim's own API docs ask that heavy users add an `email` parameter and point to this policy: `docs/api/Search.md` in <https://github.com/osm-search/Nominatim> **[V-src]** (raw: <https://raw.githubusercontent.com/osm-search/Nominatim/master/docs/api/Search.md>).
- The API supports a structured `postalcode` parameter and `countrycodes` filter (same file, **[V-src]**).
- Not confirmed: policy details for scripts at regular intervals (a search summary mentioned 4 requests/minute for bulk/scheduled use, **[V-search]**, only from an earlier query; verify before relying on it). A once-per-launch call by one person is not that, but it is why caching matters.

### Browser, CORS and User-Agent problem (the custom header)

- A browser app cannot meaningfully set `User-Agent`. MDN: the header "used to be forbidden, but no longer is. However, Chrome still silently drops the header from Fetch requests" (Chromium bug 571722). **[V-src]** <https://raw.githubusercontent.com/mdn/content/main/files/en-us/glossary/forbidden_request_header/index.md>. Android Chrome and installed PWAs run on Chromium, so on this project's target device `'User-Agent': 'PlantDashboard/1.0'` is almost certainly **ignored** and the request carries Chrome's stock UA. Other engines may honour it.
- Where a browser does honour it, `User-Agent` is not a CORS-safelisted request header (the safelist in the Fetch spec is `accept`, `accept-language`, `content-language`, `content-type`, `range`). **[V-src]** <https://github.com/whatwg/fetch/blob/main/fetch.bs>. A non-safelisted header on a cross-origin request forces a CORS preflight (`OPTIONS`). Whether `nominatim.openstreetmap.org` answers that preflight with `Access-Control-Allow-Headers` permitting `User-Agent` is **[UNVERIFIED]**. If it does not, the request would fail entirely in those browsers.
- Whether the Nominatim endpoint sends `Access-Control-Allow-Origin` on a plain GET is also **[UNVERIFIED]** (not stated in the Nominatim docs read). Browser-based apps using it are common, but that is not a primary source.
- What identifies the app to OSMF in practice is the `Referer` the browser sends from the deployed origin (default referrer policy sends the origin to cross-origin requests; the MDN note says the `Referer` is under the browser's control). Whether OSMF's policy accepts a browser-sent Referer from an app hosted at a free host such as `*.github.io` is **[UNVERIFIED]**; the policy wording quoted above allows "Referer or User-Agent", so it plausibly does. The header in the code should be removed rather than relied on; it adds nothing on Chromium and risks a preflight elsewhere.
- Sound client practice: do not send `User-Agent` from the browser; if identification is wanted, use the `email` query parameter (a Nominatim parameter, **[V-src]**), which adds no preflight. This puts the owner's email in a request URL (a privacy decision for the owner, not made here).

### Reliability risks

- Volunteer-run public instance, no SLA, can block clients and change policy without notice **[V-search]**.
- The repeated identical query per launch (section 1) is the exact pattern the policy warns about. Fix by persisting lat/lon in the Garden Profile after the first successful lookup (a design decision for ticket 14).
- Quality of `postalcode=` results for US ZIPs (centroid vs polygon, missing ZIPs, ZIP+4) is **[UNVERIFIED]**.

## 3. Open-Meteo forecast

### Usage terms and limits **[V-src]**

From the site's own source, <https://github.com/open-meteo/open-meteo-website/blob/main/src/routes/en/terms/%2Bpage.svelte> (renders at <https://open-meteo.com/en/terms>), and the API repo README <https://github.com/open-meteo/open-meteo>:

- Free API is for **non-commercial use only**. Limits: "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute", plus a 300,000 calls/month cap in the pricing table (<https://open-meteo.com/en/pricing>, source file `.../routes/en/pricing/+page.svelte`).
- "We reserve the right to block applications and IP addresses that misuse our service without prior notice." Limits are applied by IP address and application.
- "If you are using providers like Vercel, Netlify, Render, or Google Sheets you might be rate-limited earlier than expected." This concerns server-side proxies sharing IPs. A browser calling directly from the phone uses the user's own IP, so it does not apply, and it argues against adding a free serverless proxy.
- Warranty: "Open-Meteo assumes no responsibility for any inaccuracies or omissions in the data, their availability ... uninterrupted provision are not guaranteed." Terms may change at any time.
- Non-commercial examples: "Private or non-profit websites or apps that do not have subscriptions or advertising", personal home automation, tip jars/voluntary donations. Commercial examples: "Websites or apps that have subscriptions or display advertisements", "Commercial products or promotional activities". The map's out-of-scope "Garden Center storefront and affiliate links" would plausibly be "promotional activities"/advertising. **This reading is my inference, not Open-Meteo's statement**; ask them (info@open-meteo.com, listed in the terms) before shipping any monetised feature.
- Data licence: CC BY 4.0. "Include an attribution link next to any location where Open-Meteo data is displayed", e.g. `<a href="https://open-meteo.com/">Weather data by Open-Meteo.com</a>` (README "Data License"). **Action: the app does not show this today.**
- Call weighting: the pricing page source shows a call may count as more than 1 depending on variables, models, days and locations (`max(1, variablesWeight, timeWeight*variablesWeight) * locations`). For the app's request (11 variables, 7 days, 1 location) that formula gives about 1.1. This is my reading of the page's calculator code; actual server-side accounting is **[UNVERIFIED]**. Either way, one launch a day is orders of magnitude from any limit.
- Paid plans (Standard/Professional/Enterprise) add commercial use and remove daily/hourly/minute limits (pricing page source). Prices were not extracted.
- Source code is AGPLv3; relevant only if self-hosting (README), which is not warranted for one user.

### CORS from a browser

- Open-Meteo's own README lists many browser-only web apps built on the API, which is indirect evidence that browser calls work. A header-level confirmation (`Access-Control-Allow-Origin`) was not obtained: **[UNVERIFIED]**. The current call sends no custom headers, so no preflight is expected (Fetch spec safelist above).

### Reliability risks

- No SLA; may block without notice; free tier is explicitly non-guaranteed. The app already swallows errors, but it does not keep the last good forecast. Persisting the last `WeatherData` with its `fetchedAt` (and showing it as stale) would make a failed or offline launch degrade gracefully (design decision for ticket 14).

### Geocoding alternative from the same provider

Open-Meteo Geocoding API: `https://geocoding-api.open-meteo.com/v1/search`; `name` parameter accepts "Location name or postal code", results include a `postcodes` list; data is from GeoNames with a GeoNames attribution requirement. **[V-src]** `.../routes/en/docs/geocoding-api/+page.svelte`. Whether a bare US ZIP such as `20001` returns the expected single place is **[UNVERIFIED]** (test before choosing it). Its own rate and licence terms were not separately read; it is presumably covered by the same free-tier terms, **[UNVERIFIED]**.

## 4. ZIP-to-Hardiness-Zone service

### Which service this is

`zoneUtils.ts` calls `https://phzmapi.com/<zip>.json`. The service documented by its author is **`phzmapi.org`**: "The resulting data is used to create an API at phzmapi.org, in format `{ZIPCODE}.json`" (README of <https://github.com/waldoj/frostline>, **[V-src]**, raw: <https://raw.githubusercontent.com/waldoj/frostline/master/README.md>). The generator script, homepage source and `manifest.json` template all use `phzmapi.org` (`frostline.py`, `website/index.html`, **[V-src]**). **Whether `phzmapi.com` is the same service, a redirect, a lookalike or dead is [UNVERIFIED].** A single test from a normal network (`curl -I https://phzmapi.com/20001.json` and the `.org` equivalent) resolves it. If `.com` is not the author's domain, the app is sending user ZIPs to an unknown third party and a wrong/dead host would currently be hidden by the `catch { return null }`, which falls back silently to the state-level default.

### Terms, shape and coverage **[V-src]** (Frostline homepage source <https://raw.githubusercontent.com/waldoj/frostline/master/website/index.html>)

- "Free to use, no key or attribution required, no rate limit. Served as static files, so please cache responses where you reasonably can. The code is MIT-licensed." Please use the bulk files (`/all.json`, `/all.csv`) rather than iterating.
- Response example: `{"zone":"8a","temperature_range":"10 to 15","coordinates":{"lat":"38.907711","lon":"-77.01732"}}`. **Coordinates are included**, as strings in the per-ZIP files. So one call yields both zone and a ZIP centroid for Open-Meteo, removing the need for Nominatim in the ZIP flow.
- Coverage: "Not every U.S. ZIP code is in this dataset"; uncovered ZIPs return 404. `/manifest.json` lists covered ZIPs.
- Vintage: 2023 release. "The 2023 revision shifted much of the country by half a zone relative to the 2012 map."
- It is "not the official USDA Plant Hardiness Zone Map" (per PRISM's terms of service, noted in the README).
- Maintained as a personal GitHub project, hosting provider not stated in what was read, no SLA, no stated owner commitment. Treat as hobby-grade reliability. Last-update date, domain ownership and hosting were not checked: **[UNVERIFIED]**.
- ZIP-level resolution: a ZIP is a delivery area, and the service gives one zone per ZIP. In ZIPs spanning elevation or urban/rural contrasts the zone can differ from the owner's actual site. The coordinates come from third-party ZIP-location CSVs the author calls "incomplete" in `frostline.py` (**[V-src]**). Precision is ZIP-centroid.

### Underlying data: USDA / PRISM

- The 2023 Plant Hardiness Zone Map GIS data and per-ZIP CSVs are published by the PRISM Climate Group at Oregon State: <https://prism.oregonstate.edu/phzm/> (this is the source URL in `frostline.py`, e.g. `https://prism.oregonstate.edu/phzm/data/2023/phzm_us_zipcode_2023.csv`, **[V-src]** as to the URL; the file itself was not downloaded).
- Search summary of PRISM/USDA pages (**[V-search]**; not read directly): data are free but "continue to be the property of Oregon State University and are subject to OSU's terms of use"; altering the data requires a prominent disclaimer that it is not the official USDA map; USDA states the map graphic itself is public domain; the data.gov entry for the extreme-low-temperature rasters lists CC BY. These conflict on details, so **licence for bundling the PRISM CSV into the app is [UNVERIFIED]**; read the PRISM page and OSU terms before bundling.
- The zone is the 10 F band of the 1991-2020 mean annual extreme minimum temperature (PRISM/USDA, **[V-search]**; Frostline's README gives the same 30-year-minimum, 10 F, description, **[V-src]**).

### Reliability risks

- Single-maintainer static host; unknown `.com` vs `.org` situation (above).
- Zone data changes only when USDA publishes a new map (2012 to 2023). It is effectively static, which makes it ideal to look up once and store, or to bundle.

## 5. Sound alternatives and recommended shape (input for ticket 14, not a decision)

Ordered by how much risk they remove for a single-user PWA:

1. **Look up once, store, and never call again** (no new service needed): geocode and zone-lookup only when the user enters or changes the ZIP; store `lat`, `lon` and `zone` in the Garden Profile; keep a manual-entry fallback (the user already knows their zone) plus the existing state-default table. This cuts Nominatim and the zone API from every-launch to near-zero, satisfies the Nominatim caching rule, and removes two of three runtime dependencies. Open-Meteo remains the only recurring call.
2. **Use the zone API's coordinates and drop Nominatim for ZIP setup** [V-src: coordinates are in the response]. Keep Nominatim, if at all, only for non-ZIP place search. If kept: remove the `User-Agent` header, rely on the browser `Referer`, and consider `email=` (privacy trade-off).
3. **Fix the host.** Use `https://phzmapi.org/<zip>.json` after confirming it responds, or the author's `all.json` bulk file / PRISM CSV if bundling.
4. **Bundle a static ZIP table.** The author publishes `/all.json` and `/all.csv`; a static copy shipped with the PWA (service-worker cached) makes the zone lookup offline and dependency-free. File size was not measured (**[UNVERIFIED]**; roughly tens of thousands of ZIPs, plausibly a few MB uncompressed). Needs a licence check (PRISM/OSU terms and the "not official USDA map" disclaimer; see section 4) and an attribution/vintage note.
5. **Weather resilience:** persist the last successful forecast (it is deliberately dropped today) and show staleness. Add the Open-Meteo attribution link wherever forecast data is shown. Keep the call browser-direct from the phone; a free serverless proxy adds shared-IP rate-limit risk (Open-Meteo terms) and a backend ADR 0001 defers.
6. **Weather alternatives if Open-Meteo ever becomes unsuitable:** Open-Meteo's paid commercial plans (if the app is monetised); self-hosting Open-Meteo (AGPLv3, heavy for one user). Not researched, so no claims made about them: US National Weather Service API, the browser Geolocation API (would replace ZIP-based geocoding with GPS, needs HTTPS and a permission prompt), the US Census geocoder, and other ZIP APIs such as Zippopotam.us. They were unreachable from this session and are **[UNVERIFIED]** as to terms, CORS, and limits.

## 6. Quick checklist to close the unknowns (needs unrestricted network, ~10 minutes)

1. `curl -sI https://phzmapi.com/20001.json` and `https://phzmapi.org/20001.json` (status, final host, `access-control-allow-origin`).
2. `curl -s -X OPTIONS -H 'Origin: https://example.github.io' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: user-agent' -i 'https://nominatim.openstreetmap.org/search?postalcode=20001&country=US&format=json&limit=1'` to see whether the preflight succeeds with the current header.
3. `curl -sI -H 'Origin: https://example.github.io' 'https://api.open-meteo.com/v1/forecast?latitude=38.9&longitude=-77.0&current=temperature_2m'` for CORS headers.
4. Read the live pages for exact wording: <https://operations.osmfoundation.org/policies/nominatim/>, <https://open-meteo.com/en/terms>, <https://prism.oregonstate.edu/phzm/>.
5. Check `https://geocoding-api.open-meteo.com/v1/search?name=20001&count=3` returns the expected US place.

## Sources

Read directly **[V-src]**:
- Open-Meteo terms page source: <https://github.com/open-meteo/open-meteo-website/blob/main/src/routes/en/terms/%2Bpage.svelte> (live: <https://open-meteo.com/en/terms>)
- Open-Meteo pricing page source: <https://github.com/open-meteo/open-meteo-website/blob/main/src/routes/en/pricing/%2Bpage.svelte> (live: <https://open-meteo.com/en/pricing>)
- Open-Meteo geocoding docs source: <https://github.com/open-meteo/open-meteo-website/blob/main/src/routes/en/docs/geocoding-api/%2Bpage.svelte>
- Open-Meteo API README and LICENSE (AGPLv3): <https://github.com/open-meteo/open-meteo>
- Nominatim Search API docs: <https://github.com/osm-search/Nominatim/blob/master/docs/api/Search.md>
- Frostline README, homepage source, generator script (MIT): <https://github.com/waldoj/frostline>
- WHATWG Fetch standard source (CORS-safelisted request headers): <https://github.com/whatwg/fetch/blob/main/fetch.bs> (live: <https://fetch.spec.whatwg.org/>)
- MDN forbidden request header: <https://github.com/mdn/content/blob/main/files/en-us/glossary/forbidden_request_header/index.md> (live: <https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_request_header>)

Search-summary only **[V-search]** (live page not read):
- Nominatim Usage Policy: <https://operations.osmfoundation.org/policies/nominatim/>
- PRISM 2023 PHZM GIS data and terms: <https://prism.oregonstate.edu/phzm>
- USDA Plant Hardiness Zone Map: <https://planthardiness.ars.usda.gov/>; USDA ARS announcement: <https://www.ars.usda.gov/news-events/news/research-news/2023/usda-unveils-updated-plant-hardiness-zone-map/>
