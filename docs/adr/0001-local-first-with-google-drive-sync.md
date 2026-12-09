# Local-first storage with Google Drive sync, no backend yet

The app is a phone-first PWA for a single user on Android. Data lives on the device in IndexedDB (not `localStorage`) and syncs to a hidden app-data file in the user's own Google Drive, with an export/import file as a safety net. We rejected a hosted backend (Cloudflare Workers/D1, Firebase, Supabase) for now because there is one user and no paid hosting, and a local-first sync engine because of its size. Every record gets a stable ID and an `updatedAt`, and the Garden gets its own ID, so a backend can be added later for sharing a Garden with other people.

## Consequences

- Concurrent edits from two devices need merge rules (per-record `updatedAt`, with tombstones for deletions).
- Sharing a Garden with other people is deliberately out of scope until a backend exists.
- The Google Cloud project and OAuth consent setup is required.
