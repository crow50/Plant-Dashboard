# Drive sync device test (issue #83)

Sync (#84) waits on these checks, made on the owner's Android phone, because the app is browser-only and
Google's docs could not be read when the design was written (`.scratch/.../02-drive-sync-from-browser.md` marks
which claims are NOT VERIFIED). The test page does the clicking and keeps a log; you do the setting up and the waiting.

The page is **temporary**: `https://plants.ernestbaker.me/spike/drive/`, linked from Settings as "Drive sign-in test
(temporary)". It reads and writes one file, `plant-dashboard-spike.json`, in this app's hidden app-data folder. Nothing
else in Drive is touched (the scope cannot reach it).

## 1. Set up Google Cloud (about 10 minutes, once)

1. In the [Google Cloud console](https://console.cloud.google.com/), make a project (any name, for example "Plant Dashboard").
2. **APIs and Services, Library:** enable **Google Drive API**.
3. **APIs and Services, OAuth consent screen:** user type **External**. App name and your email. Scopes: add
   `https://www.googleapis.com/auth/drive.appdata` (it is listed as **non-sensitive**, so no Google review is needed).
   Publishing status: start in **Testing** and add your own Google account under **Test users**. (Question 4 below is
   about what this does, so note which status you used.)
4. **APIs and Services, Credentials, Create credentials, OAuth client ID:** type **Web application**.
   **Authorized JavaScript origins:** `https://plants.ernestbaker.me` (nothing under redirect URIs: the token flow has none).
5. Copy the **client ID** (it ends `.apps.googleusercontent.com`). It is not a secret; the page keeps it on the phone only.

## 2. On the phone

Write the time next to each answer. Press **Copy the log** after each part and paste it on #83.

**A. In Chrome (a tab).** Open the page, paste the client ID, press **Sign in**. Does a Google window open, does it
ask for consent (what does it list: only "access its own configuration data in your Google Drive"?), does it come back?
Then Create, List, Read, Update, Delete. Each should log `HTTP 200`.

**B. In the installed app.** Open the installed Plants app, Settings, **Drive sign-in test**. Repeat A. *Acceptance:
sign-in works in the installed PWA.* Note if the sign-in window opens in the app, in Chrome, or not at all, and whether
you are returned to the app.

**C. How long a token lasts.** After signing in, the page says how many minutes are left (about 59). Press **Try it
now** at about 30 minutes and again after it says the token ran out.

**D. Renewing.** When the token has run out, with the page open, press **Renew without asking**, then **Renew, same
account**. Each one logs what Google did: a token with no screen (what sync needs), a window, or an error. *Acceptance: the
re-consent frequency is written down.*

**E. Foreground only.** Sign in, lock the phone for 10 minutes, come back (the log records "hidden" and "visible") and
press **Try it now**. Then close the app completely, open it again, and see whether the page still has a token (it
will not; does sign-in now ask for consent again or just go through?).

**F. Over days (Testing mode only).** Sign in once, then try again after 8 days: Google may have expired the
authorization after 7. If you published the consent screen instead (set it to **In production**; this scope needs no
review), repeat D and F there and say which behaved better.

## 3. Post these four answers on #83

1. Does sign-in work in the installed app (B), and what does the window do?
2. Do Create, Read and Update work from the browser (A)? Any error text?
3. Token lifetime, and what a renewal does with no user action (C, D): silent, window, or error?
4. After closing the app, a day later, and (Testing mode) after 7 days: does consent come back (E, F)? Which consent
   screen status did you use?

Those, with the pasted logs, are the three acceptance criteria. #84 starts from them.

## 4. Afterwards: remove the test page

Delete `public/spike/`, the "Drive sign-in test" link in `src/tabs/Settings.tsx`, the `/spike/*` block in
`public/_headers`, the two `spike` lines in `vite.config.ts` and `e2e/drive-spike.spec.ts`, and this file (or keep
the findings here). In Google Cloud you can leave the project for #84 or delete it.
