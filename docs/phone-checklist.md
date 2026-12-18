# Phone checklist

These are by hand. For the scripted walk and how the phone is shared, see
[phone-testing.md](phone-testing.md).

Run on the production address in Android Chrome: once on the first shell deploy, then after a
change to the manifest, service worker, database version or Drive sync.

- [ ] Install from Settings. The app appears in the app drawer and opens without browser bars.
- [ ] Settings shows "Storage: protected" after installing (note it if not).
- [ ] In airplane mode, open the app and reload on the Garden tab. It renders.
- [ ] After a new deploy, "Update ready" appears on next open, and Reload applies it.
- [ ] With the installed app and a Chrome tab both open, a database version change shows "Update
      required" in the older one, and Reload recovers.
- [ ] Drive sign-in works on the production address (once Drive sync exists).
- [ ] Settings > Backup > Export downloads `plant-dashboard-YYYY-MM-DD.json` from the installed app.
- [ ] Import's file picker opens and accepts that `.json` file in the installed app, and a restore on an
      empty device (after "Erase this device's data") brings the Garden back.
- [ ] After a Replace import with Drive connected, the next sync raises the normal Garden-id prompt
      (once Drive sync exists).
- [ ] Leave a Chrome tab of the app in the background for 15 minutes or more, then Erase and Restore in
      the installed app. Both finish at once.
