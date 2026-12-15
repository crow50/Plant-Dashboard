# Phone checklist

Run on the production address in Android Chrome: once on the first shell deploy, then after a
change to the manifest, service worker, database version or Drive sync.

- [ ] Install from Settings. The app appears in the app drawer and opens without browser bars.
- [ ] Settings shows "Storage: protected" after installing (note it if not).
- [ ] In airplane mode, open the app and reload on the Garden tab. It renders.
- [ ] After a new deploy, "Update ready" appears on next open, and Reload applies it.
- [ ] With the installed app and a Chrome tab both open, a database version change shows "Update
      required" in the older one, and Reload recovers.
- [ ] Drive sign-in works on the production address (once Drive sync exists).
