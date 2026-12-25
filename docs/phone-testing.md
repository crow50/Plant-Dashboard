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

Several agent sessions, from different projects, use the one phone. **The lock is the authority.** Nobody has
to answer you before you take it, and you do not wait for anyone who is not holding it.

1. **Look at the lock.** It is the directory `~/claude-workspace/.phone-lock`, holder named on the first line
   of `owner`, with `since` and `until` lines.
2. **No lock: take it now,** without waiting for other sessions to reply. `npm run phone` takes and gives back
   the lock itself (60 minutes). For a turn of several runs, claim it first so it never looks free in between:
   `mkdir ~/claude-workspace/.phone-lock` then write four lines into `owner`: your name, what for,
   `since <ISO time>` and `until <ISO time>`. The runs then leave it in place; remove the directory when your
   turn ends. rocket-junkie's `scripts/device/phone claim "<what for>" [minutes]` does the same.
3. **Tell the other sessions once** (list them and send one message: what you are testing and until when). Do
   not wait for replies: a session that had the phone would already hold the lock.
4. **A lock is held: wait.** Do not remove it. It clears when the holder gives it back, or it **expires** at its
   `until` time (a lock made without one expires two hours after it was made). `npm run phone` takes over an
   expired lock and says so. If you need the phone sooner, ask the holder.
5. **Tell whoever is waiting** when you are done.

Why: on 2026-12-22 a session waited for every other session to answer before it took the phone, two never
did, and it missed the launch it was there to test. A lock that is free is free.

## A run

```bash
npm run build
PHONE_OWNER=<your session or name> npm run phone
```

A run takes a few minutes. It opens one tab at `http://localhost:4180` (reached through
`adb reverse`), creates a throwaway Garden, walks the Shed, prints where the screenshots are, then
clears that address's storage, closes its tab, removes its port mappings and returns to the home
screen. Look at the screenshots: the script only checks text and that nothing runs off the side.

`npm run phone:garden` walks the daily loop instead: skip setup, add an Area, add a Plant from a guide, walk
Today (complete, undo, snooze), log care with a note, make a guide of your own and add a Plant from it, then record a soil test on the Area. It takes the lock and cleans up the same way.

If a run says the phone is locked, or cannot find the tab, look at the screen: the screen sleeps after 30 seconds,
and Samsung's "accidental touch protection" can cover it (swipe up to dismiss). Wake and swipe, then run at once.

| Setting | Default | What it does |
|---|---|---|
| `PHONE_OWNER` | required | Name written in the lock |
| `PHONE_SERIAL` | the remembered file | The phone's `ip:port` |
| `PHONE_URL` | the local build | Test a deployed address instead; it must hold no Garden yet |
| `PHONE_SHOTS` | a new temp directory | Where screenshots go |

## Rules

- A tab already open at the app's address is never driven, cleared or closed: the script notes the tabs that
  exist before it opens its own, and refuses to run if Chrome reuses one. (Site storage is per address, so a
  deployed run still clears that address's storage at the end, after checking it holds no Garden.)
- Keep to the app under test. The phone may have a signed-in account: open no other tabs, apps or
  account screens.
- Add no accounts, accept no terms and change no settings on the owner's behalf.

## Adding a walk

`scripts/phone/session.mjs` does the turn: lock, server, port mappings, tab, screenshots, real
touches and cleanup. A walk is the steps only, like `scripts/phone/shed.mjs`: call `onPhone`, drive
`page` as in a Playwright test, and use `tap`, `see` and `shell` where a real touch, a native picker or
a real keystroke matters. Chrome shows Android none of the page's elements, so `tap` takes a
Playwright locator and works out the point, and `see` reads only Android's own screens.
