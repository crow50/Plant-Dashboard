# Local-first storage with Google Drive sync, no backend yet

The app is a phone-first PWA for a single user on Android. Data lives on the device in IndexedDB (not `localStorage`) and syncs to a hidden app-data file in the user's own Google Drive, with an export/import file as a safety net. We rejected a hosted backend (Cloudflare Workers/D1, Firebase, Supabase) for now because there is one user and no paid hosting, and a local-first sync engine because of its size. Every record gets a stable ID and an `updatedAt`, and the Garden gets its own ID, so a backend can be added later for sharing a Garden with other people.

## Consequences

- Concurrent edits from two devices need merge rules (per-record `updatedAt`, with tombstones for deletions).
- Sharing a Garden with other people is deliberately out of scope until a backend exists.
- The Google Cloud project and OAuth consent setup is required.

## Amended 2026-12-02

The decision stands. The Drive sync design (wayfinder map #36) sharpened its consequences:

- **Sync is foreground-only.** The browser-only Google sign-in gives roughly 1-hour access tokens and no refresh token, and renewal may need a tap. Sync runs on open, after edits, on return to online and on return to foreground. It does not run while the app is closed, and the app never promises "syncs in the background"; devices converge when each is next opened.
- **A backend that holds a refresh token is the trigger to revisit.** It is the only route to true background sync.
- **Merge is record-level last-writer-wins on `updatedAt`**, with tombstones, unioned by `id`.
- **A fixed HTTPS origin and an OAuth client are prerequisites.** `https://plants.ernestbaker.me` is the permanent origin (changed 2026-12-22 from the `*.pages.dev` name), and it goes in the client's authorized JavaScript origins.
- **The export/import file stays as the safety net** and shares one format with the sync file.

## Amended 2026-12-27 (#83, #84): a Worker keeps the refresh token

The "trigger to revisit" above has happened. The phone test (#83) showed that Google's browser-only token flow cannot renew silently in
the installed app (`prompt: 'none'` returned `popup_closed`), so it would need a tap about every hour. The owner decided: no hourly taps.

- **A small backend now exists, for sign-in only.** The site's own Worker uses Cloudflare's workers-oauth-provider and a KV namespace to
  hold each user's Google refresh token (authorization code flow). Details and setup: [docs/drive-sync.md](../drive-sync.md).
- **Gardens still live in each user's own Drive app-data folder.** The Worker never stores garden data, a name, an email address or a
  Google user id. The refresh token is stored encrypted, with a key only the user's own app tokens can unwrap.
- **Sync is still foreground-only.** A Worker that holds a refresh token could sync in the background, but nothing here does, and the app
  does not claim to. That is a separate decision.
- **Secrets:** the Google client secret (a Worker secret). The library needs no separate encryption key.
- **Still true:** merge is record-level last-writer-wins on `updatedAt`, with tombstones; the export file and the sync file share one format.
