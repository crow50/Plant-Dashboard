# Drive sync from a browser-only app

Type: research
Status: resolved
Blocked by: none

## Question

Can a browser-only PWA (no backend) sync one JSON file to the user's own Google Drive app-data folder? Cover which scope is needed, how access tokens work without a backend (token lifetime, refresh, silent re-auth), whether sync can run in the background when the app is closed, what the OAuth consent screen status (testing vs published) means for a single personal user, and what this does to ADR 0001. Write findings to research/02-drive-sync-from-browser.md.

## Answer

Findings: [research/02-drive-sync-from-browser.md](../research/02-drive-sync-from-browser.md). Caveat: the Google docs hosts were unreachable from the research session, so claims come from search-result summaries and the note marks each as summary-verified or NOT VERIFIED.

- One JSON file in the Drive app-data folder with the non-sensitive `drive.appdata` scope is feasible.
- The browser token model gives roughly 1-hour access tokens and no refresh token (refresh tokens need a backend). Renewal runs through a Google sign-in call that the docs drive from a user action; whether silent renewal works is NOT VERIFIED.
- No dependable sync while the app is closed. Periodic Background Sync is Chromium-only, engagement-gated and cannot renew tokens.
- Consent screen: Testing mode allows listed test users, but authorizations expire after 7 days there (how that applies to the token model is NOT VERIFIED). Published with a non-sensitive scope likely avoids that, not directly confirmed.
- Implication for ADR 0001: the decision stands, but sync is foreground-only (on open, on edit, on reconnect, with a visible "sign in to sync" state). A fixed HTTPS origin and an OAuth client are prerequisites, the export/import file stays, and a backend holding a refresh token is the trigger for true background sync. A short on-device spike is recommended before ticket 12.
