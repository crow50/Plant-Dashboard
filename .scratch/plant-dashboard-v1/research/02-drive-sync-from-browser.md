# Research 02: Drive sync from a browser-only app

Ticket: `.scratch/plant-dashboard-v1/issues/02-drive-sync-from-browser.md`
Related: `docs/adr/0001-local-first-with-google-drive-sync.md`
Researched: 2026-12-02

## How reliable is this note? Read first

The research environment could not reach Google's documentation hosts. Direct page fetches of `developers.google.com` and `support.google.com` failed with DNS errors (host not on the session's network allowlist), so **no primary page was read in full**. Everything below comes from search-engine result summaries of the cited primary pages (the search tool returns a short summary plus the page URL). Treat each claim as "reported by a summary of the cited page", not "read on the page".

- Claims marked **[summary-verified]** were reported by the search summary with wording attributed to the cited Google/Chrome/MDN page. They are likely right but should be re-read on the page before they drive a decision.
- Claims marked **[NOT VERIFIED]** are my inference, or the summaries conflicted or were silent.
- To redo this properly, allow `developers.google.com`, `support.google.com`, `developer.chrome.com` and `developer.mozilla.org` in the session network settings and re-fetch the URLs listed under "Sources".

## Short answer

Yes, a backend-free PWA can read and write one JSON file in the user's Drive `appDataFolder`, using the non-sensitive `drive.appdata` scope and the Google Identity Services (GIS) token model. The catch is the auth lifecycle: the browser-only token model gives a roughly 1 hour access token and no refresh token, so every session re-acquires a token through GIS (often needing a user-initiated click). Sync while the app is closed is not dependable. Sync should therefore be foreground only: on open, on edit, and on return to online. For one personal user, the consent screen can stay in Testing, but then the user must be a listed test user and may see an "unverified app" warning (and see the 7-day caveat below, which needs checking for the token model).

## 1. Scope and app-data folder

- `appDataFolder` is a special hidden folder, accessible only by the app and hidden from the user and from other Drive apps; it cannot be browsed in the Drive UI. [summary-verified] https://developers.google.com/workspace/drive/api/guides/appdata
- Required scope: `https://www.googleapis.com/auth/drive.appdata`, described as "See, create, and delete its own configuration data in your Google Drive". The guide calls it a non-sensitive scope. [summary-verified] https://developers.google.com/workspace/drive/api/guides/appdata ; scope list: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- The folder is created automatically when a file is created in it; you create a file by setting `parents: ["appDataFolder"]` in the file metadata. [summary-verified] same guide.
- To list or search it in Drive API v3 you must set `spaces=appDataFolder` (the scope alone does not return app data). [summary-verified] same guide, v3 vs v2 notes: https://developers.google.com/workspace/drive/api/guides/v3versusv2
- Practical consequence: one `plant-dashboard.json` file in `appDataFolder` is enough; only this one narrow scope is needed (no `drive` or `drive.file`).
- [NOT VERIFIED] Storage quota / file size limits for app data, and whether the data is deleted when the user revokes the app or uninstalls it. I did not get a summary covering this. Check the appdata guide. (Relevant to ADR: the export/import safety net should stay.)
- [NOT VERIFIED] That a Drive scope listing explicitly shows `drive.appdata` as "non-sensitive" in the scopes table. The appdata guide summary says so; the separate verification summary said it could not confirm classification. The authoritative place is https://developers.google.com/identity/protocols/oauth2/scopes (not read).

## 2. Access tokens without a backend

- GIS has two authorization models: the token (implicit-style) model, which runs entirely in the browser, and the authorization code model, which needs a backend to exchange the code for tokens. Choosing guide: https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model (not fetched; [NOT VERIFIED] verbatim wording).
- Token model: the page calls `google.accounts.oauth2.initTokenClient(...)` and `requestAccessToken()`. Google's guide says there is no need to store per-user refresh tokens on your server; when the token expires, you obtain a new one by calling `requestAccessToken()` again, in response to a user-driven event. [summary-verified] https://developers.google.com/identity/oauth2/web/guides/use-token-model
- **No refresh token in the browser token model.** Refresh tokens come only from the authorization code flow, which requires a server to hold the client secret and exchange the code. [summary-verified, consistent across summaries] https://developers.google.com/identity/oauth2/web/guides/overview and https://developers.google.com/identity/protocols/oauth2/web-server
- **Lifetime:** user access tokens last about 1 hour. The GIS migration guide's sample response shows `expires_in: 3599`. [summary-verified] https://developers.google.com/identity/oauth2/web/guides/migration-to-gis ; https://developers.google.com/identity/openid-connect/reference (defines `expires_in` as seconds from issuance). The migration guide says to request a new token when the existing one expires or is revoked, and its sample retries `requestAccessToken()` after a 401. [summary-verified]
- **Silent re-auth limits:**
  - `prompt: 'none'` (OAuth/OIDC) makes the server show no UI and return an error if the user isn't authenticated or hasn't already consented. [summary-verified, general OAuth endpoint, not GIS-specific] https://developers.google.com/identity/openid-connect/openid-connect
  - GIS `requestAccessToken()` starts a pop-up flow. Google's own samples call it from a button click and use `{prompt: ''}` for an existing session and `{prompt: 'consent'}` for a first grant. [summary-verified] https://developers.google.com/workspace/tasks/quickstart/js
  - [NOT VERIFIED] Whether `requestAccessToken({prompt: 'none'})` succeeds without any visible UI for a previously-consented, still-signed-in Google user, and whether it must run inside a user gesture to avoid popup blockers. No summary stated either rule. The user-driven wording above suggests a click is the safe design; test on the real Android Chrome PWA.
  - [NOT VERIFIED] Effect of Chrome's third-party cookie changes and of the installed-PWA (standalone window) context on the popup flow. Needs an on-device test.
- Net: after the first consent, the user will likely tap something (or see a brief popup) roughly once per session or per hour. A sync design that treats auth as "may need the user" is the safe one.

## 3. Background sync when the app is closed

- Periodic Background Sync (`periodicSync.register(tag, {minInterval})`, `periodicsync` event in the service worker) exists in Chromium. Per Chrome's docs, timing is not controlled by the developer; firing depends on the site engagement score (no event if the score is zero), previously used network, and device power/connectivity; frequency follows how often the user uses the app. [summary-verified] https://developer.chrome.com/docs/capabilities/periodic-background-sync ; permission `periodic-background-sync`: https://developer.mozilla.org/en-US/docs/Web/API/PeriodicSyncManager/register
- Community reports (GitHub issues, anecdotal, not authoritative) say: installed apps only, roughly a 12 hour floor, real cadence 24 to 36 hours, registrations that succeed but never fire, and Brave on Android effectively blocking it. The 12 hour and installed-only claims were **not** found in Chrome's docs. [NOT VERIFIED]
- The WICG explainer reportedly says it was never specified or shipped in a browsing engine, conflicting with Chrome shipping it. [NOT VERIFIED] https://github.com/WICG/background-sync/blob/main/explainers/periodicsync-explainer.md . Not in Firefox or Safari per MDN-style compatibility (not verified here).
- One-off Background Sync (`sync` event) retries a queued action when connectivity returns: https://developer.chrome.com/blog/background-sync (not fetched). It would still need a valid access token inside the service worker, and the token model cannot refresh silently there ([NOT VERIFIED] whether GIS works inside a service worker at all; GIS is a page-side library that opens a popup, so it very likely cannot run in a service worker).
- Conclusion: even if the service worker wakes, it has at most a possibly-expired (1 hour) token and no way to renew it without a page and user interaction. Real "closed app" sync would need a backend-held refresh token, which ADR 0001 rules out for now. Background sync is, at best, a best-effort upload of a queued change using a token that happens to still be valid.

## 4. Consent screen: Testing vs In production, one personal user

- Testing status: limited to 100 test users listed on the consent screen; only listed accounts can authorize. [summary-verified] https://support.google.com/cloud/answer/15549945 and https://developers.google.com/identity/protocols/oauth2/production-readiness/overview
- Testing: authorizations from test users expire 7 days after consent (the refresh token, if offline access was requested, expires too). The exception is apps requesting only `openid`, `email`, `profile`. [summary-verified] same pages. [NOT VERIFIED] How this 7-day rule applies to the GIS token model, which issues no refresh token. It plainly shortens "remembered consent" (the user may have to re-consent about weekly), but I could not confirm the exact effect on `requestAccessToken()` behaviour.
- In production (published), the 7-day limit goes away; refresh tokens generally last until revoked or unused for a long time (typically 6 months). [summary-verified] https://developers.google.com/identity/protocols/oauth2 (not relevant to token model, which has none).
- Published but unverified: apps requesting sensitive or restricted scopes show the unverified-app warning and are capped at 100 total users (lifetime cap, cannot be reset). Verification is required for public apps with sensitive or restricted scopes. [summary-verified] https://developers.google.com/identity/protocols/oauth2/production-readiness/overview ; https://support.google.com/cloud/answer/13464323 ("When is verification not needed")
- Whether `drive.appdata` (non-sensitive) avoids both the warning screen and verification when published: the guide says non-sensitive, and the verification rules tie warnings/caps to sensitive or restricted scopes, so it most likely does. [NOT VERIFIED] directly; confirm on https://support.google.com/cloud/answer/13464323 and the scopes list.
- For a single personal user, either works:
  - Testing: add your own Google account as a test user. Cost: possible "app not verified" interstitial, and the 7-day consent expiry above.
  - Published (In production) with a non-sensitive scope: likely no verification and no 7-day expiry; one user is far below any cap. [NOT VERIFIED] fully, see above.
- Also needed regardless: a Google Cloud project, an OAuth Web client ID with the app's origin in "Authorized JavaScript origins" (so a hosting origin, such as the PWA's HTTPS URL, must be fixed before sync works), and compliance with the API Services User Data Policy. https://developers.google.com/identity/protocols/oauth2/policies

## What this means for ADR 0001

1. The core decision stands: IndexedDB as the source of truth plus a single JSON file in `appDataFolder` is technically feasible with no backend and only `drive.appdata`.
2. Add to Consequences: sync is foreground-only. The token model gives about 1 hour tokens, no refresh token, and renewal that may need a user gesture or popup. Sync triggers should be on app open, after local edits (debounced), and on reconnect, with a visible "needs sign-in to sync" state rather than silent failure.
3. Add to Consequences: no dependable sync while the app is closed. Periodic/Background Sync is Chromium-only, engagement-gated and not guaranteed, and cannot renew tokens. Do not promise "syncs in the background". Device-to-device convergence happens when each device is next opened.
4. The "backend can be added later" door covers this: a small backend holding a refresh token (authorization code flow) is the way to get true background sync. That is the trigger to revisit.
5. Consent screen: record the choice (Testing with yourself as test user, or Published with a non-sensitive scope) and the fixed hosting origin as a prerequisite. If Testing is used, accept the weekly re-consent annoyance, pending the unverified 7-day question above.
6. Keep the export/import file as the safety net (also covers the unverified question of data deletion on revoke).
7. Open questions worth a small on-device spike before ticket 12 (Drive sync design): does `requestAccessToken({prompt:'none'})` work silently in the installed Android PWA, and what does the 7-day Testing expiry look like in practice.

## Sources

Google Identity Services / OAuth
- https://developers.google.com/identity/oauth2/web/guides/use-token-model
- https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model
- https://developers.google.com/identity/oauth2/web/guides/overview
- https://developers.google.com/identity/oauth2/web/guides/migration-to-gis
- https://developers.google.com/identity/protocols/oauth2
- https://developers.google.com/identity/protocols/oauth2/web-server
- https://developers.google.com/identity/openid-connect/openid-connect
- https://developers.google.com/identity/openid-connect/reference
- https://developers.google.com/workspace/tasks/quickstart/js

Drive API
- https://developers.google.com/workspace/drive/api/guides/appdata
- https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- https://developers.google.com/workspace/drive/api/guides/v3versusv2
- https://developers.google.com/identity/protocols/oauth2/scopes

Consent screen / verification
- https://developers.google.com/identity/protocols/oauth2/production-readiness/overview
- https://support.google.com/cloud/answer/15549945
- https://support.google.com/cloud/answer/13464323
- https://developers.google.com/identity/protocols/oauth2/policies

Background sync
- https://developer.chrome.com/docs/capabilities/periodic-background-sync
- https://developer.chrome.com/blog/background-sync
- https://developer.mozilla.org/en-US/docs/Web/API/PeriodicSyncManager/register
- https://github.com/WICG/background-sync/blob/main/explainers/periodicsync-explainer.md
