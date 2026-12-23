# Review screenshots

`npm run screenshots` takes the same fixed set of pictures every time, so a person, or a Gemini review
(see the workspace CLAUDE.md), can look at the whole app in one go and compare before with after.

## Run it

```bash
npm run screenshots                   # builds, then writes screenshots/latest/
SHOTS_LABEL=before npm run screenshots   # screenshots/before/, to keep one set while you change the UI
```

Run it once with `npx playwright install chromium` first if Playwright has no browser yet. It is not part of
`npm run e2e` or CI: its own config is `playwright.screenshots.config.ts`, and its files end in `.shots.ts`.

## What it writes

```
screenshots/<label>/            label defaults to "latest"; the whole folder is git-ignored
  manifest.json                 what each file is, the viewports, the clock
  phone/NN-<id>.png             390x844 at 2x, touch, full page
  desktop/NN-<id>.png           1280x800 at 1x, full page
```

Hand the folder to a reviewer in one call, for example
`gemini -p "Review these screens" @screenshots/latest/` from the repo root.

## Why two runs give the same bytes

- **Fixed data.** Each run restores the Garden in `e2e/screenshots/fixture.ts` (ids and dates written out)
  through the app's own "Restore from a backup file". A new profile every run, so nothing carries over.
- **Fixed clock.** `page.clock.setFixedTime` pins `Date`; the fixture says what "today" is.
- **Nothing moving.** `animations: 'disabled'`, `caret: 'hide'`, `reducedMotion: 'reduce'`, the service worker
  blocked, requests to any other origin aborted, fonts awaited, locale `en-US`, time zone New York, light scheme.
- **Fixed viewports**, set in the config.
- **Masked.** The Settings version line changes with each build, so it is painted over (the magenta bar).

Add or change a page in `e2e/screenshots/shots.ts`. Plants and Tasks are not in the fixture because the app
cannot hold them yet (issue #41); add them to the fixture when it can.
