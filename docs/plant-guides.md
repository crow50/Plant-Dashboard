# Built-in Plant Guides

One file per guide: `src/data/guides/<slug>.yaml`. The filename is the guide's id. The fields are
in `src/guides/schema.ts`; the pests and diseases that `risks` may name are in
`src/data/issues.yaml`. `npm run build` checks every file and bundles them as
`virtual:plant-guides`.

Write guidance in our own words from plain facts, and list every source. See ADR 0002.

## Review stamps

A drafting change leaves all three stamps `null`. Only a person sets one, after comparing the
section with at least two of the guide's sources. Every source needs `accessed` first.

```yaml
reviews:
  core: { by: <your name>, on: 2026-12-20, revision: 1 }
  feeding: null
  companions: null
```

`revision` is the guide's `revision` at the time you stamp. Stamping is not a content change.

- `feeding` covers `feederClass`, `maxRate`, `feedingPlan` and `tasks.feed`. The app shows feeding
  amounts only when it is stamped.
- `companions` covers `companions`, `badNeighbours` and `neighbourNote`.
- `core` covers everything else except `sources`.

## Changing a guide

The build compares the files with `main`:

- A content change raises `revision` by exactly 1 and sets `revisedOn`.
- Changing a stamped section means clearing that stamp (`null`) or applying it again at the new
  revision.
- For a typo in `description` or `careNotes` only, label the pull request `guide-typo` and re-run
  the `build` job. No bump is needed. Locally, set `GUIDE_TYPO_ONLY=true`.

## Retiring a guide

Never delete or rename a file. Replace its whole content with a tombstone:

```yaml
retired: { on: 2027-01-05, reason: Merged into another guide, replacedBy: <slug> }
```
