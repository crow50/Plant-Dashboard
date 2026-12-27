# Google Drive sync

A Garden is kept on the phone and, once the owner signs in, in their own Google Drive. This page says how it works, what is
stored where, how to set it up, and how to check it. The decision is in [ADR 0001](adr/0001-local-first-with-google-drive-sync.md)
and issues #48, #83 and #84.

## What it does

- Signs in to Google once. After that the app renews its access **with no tap**: the phone test (#83) showed that the browser-only
  flow cannot renew silently, so the Worker keeps the renewal.
- Keeps one file, `plant-dashboard.json`, in the Drive's **app-data folder**: a hidden folder that only this app can see. It is the
  same file format as Export, with a header (`deviceId`, `exportedAt`, `compactedThrough`).
- Merges record by record (the later `updatedAt` wins, a deletion beats an older edit): [`src/sync/plan.ts`](../src/sync/plan.ts).
- Runs **only while the app is open**: on open, ten seconds after an edit, on return to the app, and when the phone is back online.
  It never claims to sync in the background.

## The parts

```
phone (the app)  --- /authorize, /oauth/token, /api/* --->  Worker (this site's own)  --- Google token endpoint
      |                                                          |  (workers-oauth-provider, KV)
      +---------- reads and writes its one file ----------> Google Drive (www.googleapis.com)
```

- **The Worker** (`src/worker/sync/`) is an OAuth server (Cloudflare's [workers-oauth-provider](https://github.com/cloudflare/workers-oauth-provider))
  between the app and Google. The app is its one client, registered by the Worker itself (public client, PKCE). Google is the
  "upstream": the Worker sends the person to Google, takes Google's tokens on the way back, and keeps them as the grant's `props`.
  Only its own site's address reaches it: `/authorize`, `/auth/*`, `/oauth/*`, `/api/*`.
- **The app** (`src/sync/`) signs in to the Worker (not to Google), renews its own token with a plain request, asks the Worker for a
  Google access token, and talks to the Drive itself. The Worker never sees the Garden.

### What the Worker keeps, and does not

| Kept | Where | How |
|---|---|---|
| Google **refresh token** | KV, as the grant's props | Encrypted (AES-GCM) with a key that only the app's own refresh token can unwrap. KV on its own, or a copy of it, reveals nothing. |
| A Google **access token** (about an hour) | KV, as the access token's props | The same, wrapped by the app's access token. Never the refresh token. |
| The app's tokens, codes, the client secret | KV | Only as hashes. |
| A random id per sign-in | KV | The grant's `userId`. **No name, no email address, no Google user id.** |
| The Google **client secret** | A Worker secret | Never in the repository, never sent to the browser. |

It stores **no garden data**. There is no encryption key to look after: the library derives a key per grant from the app's own
tokens, so the Worker cannot read a refresh token at rest unless the phone presents its token. The practical meaning: syncing
happens only when the phone asks, and the Worker cannot sync on someone's behalf.

### What happens when

- **Renewal.** The app renews its token (about hourly, with a plain request) and the Worker renews Google's access token in the
  same step. The app's refresh token rotates on use.
- **Someone removes the app from their Google account** (myaccount.google.com/permissions). The next renewal gets `invalid_grant`
  from Google; the Worker ends the grant and the app is told, so Settings says "Sign in to Google again". Up to an hour of syncing may
  still work, until the current access token ends.
- **Google is down, or the Worker is.** Nothing is ended: Settings says it could not reach Google and it tries again.
- **A wrong client secret** (a setup fault) never ends anyone's grant: it answers `server_error`.
- **Disconnect** in Settings asks Google to revoke (which ends the refresh token too), ends the grant at the Worker, and forgets
  everything on the phone. The Garden stays on the phone and in the Drive. If the Worker cannot be reached, Settings says so and where to
  remove the access by hand.
- **Idle.** A grant not used for 180 days (Google's own limit for an unused token is six months) is dropped.

## Setting it up

This is done once, by the owner, in Google Cloud and Cloudflare.

### Google Cloud

In the project that holds the OAuth client from the #83 test:

1. **Publishing status: "In production".** (Google Auth platform, Audience, Publish app.) The scope is non-sensitive, so no review is
   needed. In *Testing*, Google ends refresh tokens after **7 days**, and the app would need a tap every week. This matters.
2. **Scopes (Data Access):** only `https://www.googleapis.com/auth/drive.appdata`.
3. **The OAuth client** (type: Web application) needs an **Authorized redirect URI**:
   `https://plants.ernestbaker.me/auth/google/callback`. The authorized JavaScript origin from the test is no longer used and can be
   removed.
4. Note the client's **ID** and **secret** (the client's page shows both).

### Cloudflare

1. **A KV namespace.** Workers and Pages, KV, Create a namespace (any name, for example `plant-dashboard-oauth`). Copy its **ID**.
2. **Put that ID in `wrangler.jsonc`**: remove the two slashes in front of `"kv_namespaces"` and replace the placeholder. (It is left
   off in the repository on purpose: a binding without a real ID would fail the deploy of the whole site. Until it is there, the sync
   routes answer "Sync is not set up yet" and nothing else changes.)
3. **Two secrets** on the worker `plant-dashboard` (Settings, Variables and Secrets, add each with type **Secret**, or
   `npx wrangler secret put <NAME>`):
   - `GOOGLE_CLIENT_ID`: the client ID.
   - `GOOGLE_CLIENT_SECRET`: the client secret.
   Both are Secrets, not plain variables, because a plain variable set in the dashboard is removed by the next deploy when it is not
   in `wrangler.jsonc`.
4. Deploy (a push to `main` does it).

### Checking it

- Open `https://plants.ernestbaker.me/auth/client`. It answers `{"clientId":"..."}` when it is set up, and
  `{"error":"sync_not_set_up", ...}` while a setting is missing.
- On the phone: Settings, **Sign in with Google**. Google asks to let the app "see and edit its own configuration data in your Google
  Drive". After that, **Last synced** appears, and a second phone can use **Restore from Google Drive** on its first screen.
- After about an hour, **Sync now** still works with no tap: that is what this was for.

To check the Worker without Google, run `npm run build && npm run sync:e2e`: it runs the real Worker in workerd against a stand-in
for Google and drives the whole sign-in, renewal, revocation and disconnect.

## Limits to know

- **KV on the free plan** allows 1,000 writes a day. Each renewal writes a few keys, so one or two phones are far inside it; many
  users would need the paid plan.
- **KV is eventually consistent** (a change can take up to a minute to be seen everywhere). The library keeps the previous refresh
  token valid until its replacement is first used, so a renewal that loses its answer can simply be retried.
- **Sign-in is tied to one address**, `https://plants.ernestbaker.me`. The old `workers.dev` address answers "Sync works at ...".
- **Two phones making the very first file at the same moment** end up in one file (the run looks again just before creating). If two
  were ever made, the older one is used.
- **Not built yet**, still on #84: the Shed's "Check stock" note and Stocktake for a supply both phones changed (the Worker-free
  merge already reports which), the "not backed up" banner after seven days without a sync, a tab dot, and Delete Drive copy.

## Provenance (W3C PROV-DM)

Following the standard in `CLAUDE.md`. The stored records stay the source of truth; this is how a sync is described.

| Thing | PROV | Notes |
|---|---|---|
| The Drive file `plant-dashboard.json` | **Entity** | Each upload is a new version (`wasDerivedFrom` the one it merged over). Its header names the device (`deviceId`) and the time (`exportedAt`), which is `wasGeneratedBy` a sync. |
| One sync run | **Activity** | `used` the Drive file at the version it read and the device's records; generated the merged records and, if the Drive lacked something, the next version of the file. `wasAssociatedWith` the device. |
| A phone (`deviceId`) | **Agent** (software) | Acts on behalf of the owner. |
| The Worker | **Agent** (software service) | Acts on behalf of the owner when it renews Google's access. It keeps a grant, never a Garden. |
| Google (Drive, sign-in) | **Agent** (service) | Holds the file; issues the tokens. |
| The owner's consent at Google | **Activity** by the owner (person) | `wasInfluencedBy` by the app's request. The Worker's grant `wasGeneratedBy` it. |

Still missing (see `CLAUDE.md`): **per-record actor.** The file says which device wrote it, not which device wrote each record.

## Where the code is

- `src/worker/sync/provider.ts`: the OAuth server, the Google steps, the renewal and revocation rules. Tests run the real library
  with a fake KV and a fake Google (`provider.test.ts`); `scripts/sync-e2e/run.mjs` runs it in workerd.
- `src/sync/plan.ts` (#270): the merge rules. `src/sync/run.ts`: the steps of one run. `src/sync/auth.ts`, `drive.ts`, `service.ts`,
  `triggers.ts`: sign-in and renewal, the Drive file, one run at a time, when to run. `SyncSection.tsx`, `SyncCallback.tsx`: the screens.
- The service worker must not answer `/authorize`, `/auth/*`, `/oauth/*` or `/api/*` with the app: `vite.config.ts` and
  `scripts/check-sw.mjs`.
