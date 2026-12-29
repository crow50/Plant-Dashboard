# Error reporting (opt-in)

A device can choose, in Settings, to send a report when the app crashes. It is **off unless the
owner of the device turns it on**, and it does not exist at all in a build made without a DSN.

## What a report holds, and what it never does

Held: the kind of error (`TypeError`), where in the app's code it happened (file, function, line,
column), the release, and the SDK's own name and version.

Never: the error's message (messages can quote what was typed), anything from the Garden, the page
or its URL, ZIP code, zone, cookies, headers, a user or device identifier, console output, clicks
or fetch calls (no breadcrumbs), local variables, or source lines. Two locks, both tested:

1. `src/telemetry/errorReporting.ts` starts the SDK with **no default integrations** (only uncaught
   errors and unhandled rejections), `maxBreadcrumbs: 0`, no client reports, and every
   `dataCollection` category off. Sentry SDK 11 replaced `sendDefaultPii` with `dataCollection`,
   whose defaults collect most things, so each category is switched off by name.
2. `scrubEvent` (`beforeSend`) strips the event again before it leaves, so a future SDK default
   cannot widen it.

## How a report travels

```
browser (SDK, tunnel option) --POST /telemetry/envelope--> this site's Worker --> GlitchTip
```

- **Same origin.** The CSP stays `connect-src 'self' https://api.open-meteo.com https://phzmapi.org https://www.googleapis.com` (the last for Drive sync, #84).
  The tracker's address is not in the app, and an ad blocker does not see a third-party request.
- **`src/worker.ts`** is the only server code. `wrangler.jsonc` sends `/telemetry/*` to it
  (`assets.run_worker_first`), as does anything that looks like a file (`/*.*`), so a file that is not there answers 404 and not the app (`src/worker/assets.ts`, issue #188); the pages themselves (`/garden`, `/plants/<id>`) are static fallbacks and never run it.
- **`src/worker/envelope.ts`** forwards a body only if it is POST, at most 32 KB, and exactly one
  `event` item whose DSN key and project match the secret below. Sessions, attachments, a second
  item and anything not JSON get `400`. It forwards no request header (so no IP address, user agent
  or cookie) and builds the upstream URL from the secret, never from the request. Unset secret: `404`.
- The device's address is not passed on. Cloudflare, which serves the app, sees it as for any page.

## Turning it on for a deployment

Nothing reports until all three are done. The project and tunnel rules exist; the other two need the
owner's Cloudflare login.

1. **GlitchTip project: done.** `plant-dashboard`, project id **4** (IP scrubbing on), made on the
   Pi. The public ingest host's tunnel lists it (`^/api/(2|3|4)/envelope/?$`, `sentry/README.md`).
   The same project is reachable on `glitchtip.ernestbaker.me` (the host for this app and the other non-Rocket-Junkie apps). The DSN (`https://<key>@glitchtip.ernestbaker.me/4`) is in that README on the Pi, not in this repo.
2. **The Worker secret**, from a checkout of this repo (once, with a Cloudflare login):

   ```
   npx wrangler secret put GLITCHTIP_DSN     # paste the DSN
   ```

   Until then the route answers `404` and nothing is forwarded.
3. **The build variable** `VITE_SENTRY_DSN` (the same DSN; its key is a public ingest key and ends
   up in the bundle) in the Cloudflare dashboard: the `plant-dashboard` worker, Settings, Build,
   Variables and secrets. Optionally `VITE_RELEASE`. Then redeploy. Without it Settings has no
   "Help fix bugs" card.

If a report does not arrive, post any valid envelope to `/telemetry/envelope` and read the answer: `404` secret not
set, `400` not one event for this project (or the build's DSN differs from the secret's key or project), `413` too big,
`502` with `X-Upstream: <status>` (the tracker refused it, for example `403` for a wrong key) or
`X-Upstream: unreachable` (the Worker could not connect). `204` means it was forwarded.

To stop: remove the secret (reports stop at once and the app is unaffected), or rotate the key in
GlitchTip. A device's own switch is in Settings.

## Notes

- The choice is kept in `localStorage` (`plant-dashboard:error-reporting`), on this device only. It
  is not in a backup and not synced, and **Erase this device** does not clear it. Clearing site data does.
- The SDK loads on demand (a separate 32 KB gzipped chunk, still precached for offline use) and only
  runs on a device that opted in.
- `Root.tsx` also reports a store that will not open, since that is a crash the app catches itself.
- Anyone with the DSN key can post events to the project, as with any public DSN. The size and shape
  checks above limit what a forged post can be; the real remedies are key rotation and a rate limit.
