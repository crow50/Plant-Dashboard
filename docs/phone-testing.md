# Testing on the phone

A desktop browser cannot show what the Android keyboard and pickers do to a form, or how a screen
looks on the device. `npm run phone` walks the app on a dedicated test phone over wireless adb,
using Chrome on the phone and this working copy's production build.

For the things only a deployed address can show (install, updates, Drive sign-in), see
[phone-checklist.md](phone-checklist.md).

## Once per computer

1. Install `adb`, run `npm ci`.
2. On the phone, open **Developer options > Wireless debugging > Pair device with pairing code**,
   then `adb pair <ip>:<popup-port> <code>`. Pairing lasts.
3. Put the **IP address & Port** from the main Wireless debugging screen in
   `~/.config/android-test-phone/serial` (shared with other projects, never committed). The port
   changes after a reboot or a toggle: if it stops connecting, ask the owner for the new one.

## Sharing the phone

Several agent sessions, from different projects, use the one phone.

1. **Ask first.** Message every other session that could be on it and wait for each to answer. A
   free lock is not proof that the phone is idle.
2. **The lock** is the directory `~/claude-workspace/.phone-lock`, holder named on the first line
   of `owner`. `npm run phone` takes and removes it itself, and refuses if someone else holds it.
   For a turn of several runs, claim it first so it never looks free in between:
   `mkdir ~/claude-workspace/.phone-lock && echo <name> > ~/claude-workspace/.phone-lock/owner`.
   The runs then leave it in place; remove the directory when your turn ends.
3. **Never remove another session's lock.** Ask that session.
4. **Tell whoever is waiting** when you are done.

## A run

```bash
npm run build
PHONE_OWNER=<your session or name> npm run phone
```

A run takes a few minutes. It opens one tab at `http://localhost:4180` (reached through
`adb reverse`), creates a throwaway Garden, walks the Shed, prints where the screenshots are, then
clears that address's storage, closes its tab, removes its port mappings and returns to the home
screen. Look at the screenshots: the script only checks text and that nothing runs off the side.

| Setting | Default | What it does |
|---|---|---|
| `PHONE_OWNER` | required | Name written in the lock |
| `PHONE_SERIAL` | the remembered file | The phone's `ip:port` |
| `PHONE_URL` | the local build | Test a deployed address instead; it must hold no Garden yet |
| `PHONE_SHOTS` | a new temp directory | Where screenshots go |

## Rules

- Keep to the app under test. The phone may have a signed-in account: open no other tabs, apps or
  account screens.
- Add no accounts, accept no terms and change no settings on the owner's behalf.

## Adding a walk

`scripts/phone/session.mjs` does the turn: lock, server, port mappings, tab, screenshots, real
touches and cleanup. A walk is the steps only, like `scripts/phone/shed.mjs`: call `onPhone`, drive
`page` as in a Playwright test, and use `tap`, `see` and `shell` where a real touch, a native picker or
a real keystroke matters. Chrome shows Android none of the page's elements, so `tap` takes a
Playwright locator and works out the point, and `see` reads only Android's own screens.
