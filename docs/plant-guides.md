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
  core: { by: crow50, on: 2026-12-20, revision: 1 }
  feeding: null
  companions: null
```

`revision` is the guide's `revision` at the time you stamp. Stamping is not a content change.

Stamps credit the owner as `crow50`, the name the app shows ("Reviewed by crow50"). The seven first guides
were stamped as `EJ`; on 2026-12-24 `by` was renamed to `crow50` with `on` and `revision` unchanged. That is the
same person under the name they want shown, not a new review.

- `feeding` covers `feederClass`, `maxRate`, `feedingPlan` and `tasks.feed`. The app shows feeding
  amounts only when it is stamped.
- `companions` covers `companions`, `badNeighbours` and `neighbourNote`.
- `core` covers everything else except `sources`.

To read a guide before stamping it, open the Guides screen in the app (Garden tab, **Browse the built-in guides**). It shows the
whole guide, its sources and each section's stamp, and links to the file. Stamping is still a change to the file. Feeding
amounts of an unreviewed section are not shown there either; read those in the file.

## Toxicity

Every built-in guide records it for people and pets (issue #128). A guide without it gets a build
warning, which becomes an error once all guides have it.

```yaml
toxicity:
  people: { status: none-found }
  pets: { status: reported, note: Causes vomiting in dogs and cats., animals: [dogs, cats] }
```

- If any source reports toxicity for a group, it is `reported`, even when another lists none.
- Never write that a plant is not toxic. With `none-found`, the app writes the wording itself.
- `animals` names the pets the sources cover; leave it out when they cover dogs, cats and horses.
- Sources for pets: ASPCA Animal Poison Control, then the NC State Plant Toolbox. For people:
  MedlinePlus, or a peer-reviewed or extension source. List each in `sources` with `accessed`.
- It is part of `core`, so adding it to a signed-off guide clears that stamp.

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

## Truth finding report

Where sources disagree about a number, a month or a plain choice, `npm run truth -- <slug>` works out which
value the weighted sources favour and how far to trust each source (issue #106). It helps the reviewer and
never sets a stamp. A flagged field does not block one.

Inputs, all in `src/data/claims/`:

- `<slug>.claims.yaml`: the sources (tier, region, the date read), the fields they speak to, and each claim with
  the `evidence` written down. `quote` stays empty until someone copies the sentence from the page. A value
  converted from a phrase, such as the midpoint of "5 to 7 days", says so in `note`. A source that restates another is declared
  by hand with `derivedFrom`; where both speak they count as one vote.
- `truth.config.yaml`: the tier weights, region weights, thresholds and loop settings. Edit these, not the code.

Outputs, made by the script and checked in (a test fails when they are out of date):

- `docs/guides/truth/<slug>.md`: the report. Read **Flagged fields** first, then the table of every field.
- `src/data/claims/<slug>.result.json`: the same result as data.
- `src/data/claims/<slug>.prov.json`: the W3C PROV-DM record (PROV-JSON), written by `npm run truth:prov -- <slug>`
  with the Python `prov` library (`pip install -r scripts/truth/requirements.txt`). Every source, retrieval,
  claim, resolved value and review stamp is in it, with `wasDerivedFrom` from each claim to its source and from
  each resolved value to the claims it used.

Reading the report: **Pick** is the weighted median (numbers) or heaviest vote (choices, month sets).
**Support** is the share of the weight that agrees with it. **Flags** are low support (under 60 percent), one
source, no source, a tie, or a guide value other than the pick. After a run, a source that keeps landing away from
the picks shows a reliability below 1; one that speaks to few fields stays near its prior.

Record a claim only where the cross-check shows the page was read and what it says. A drafted table that lists
sources without reading them is not a claim, and a guide with no claims file shows as not compared yet. A page
about a different species is not recorded either.

To add a guide: write its claims file from the cross-check table, then run both commands and commit the outputs.
The short form names the guide's own sources, so nothing is recorded twice:

```yaml
guide: fig
region: { state: FL, zone: 9b }
sources:                       # short id: the source's name in the guide's `sources`
  gs: "UF/IFAS Gardening Solutions, Figs"
claims:                        # field (its path in the guide): what each source says
  minTempF: { gs: 18 }
```

Address, date read and `derivedFrom` come from the guide. Tier and region come from the web address, by the
`domains` table in `truth.config.yaml`; a source can override them (`{ name: ..., tier: ..., region: { state: FL } }`).
A list of months is written `[12, 1, 2]`, and a figure worked out from a
phrase as `{ value: 108, note: "midpoint of 8 to 10 ft" }`. Record only what a source that was read says.

The same flags show on the guide's page in the app (Guides screen), under the section they concern: Facts,
Feeding or Companions. The build works them out from the claims, so they are never out of date there.

**Neighbour claims** are not copied into claims files. `src/guides/truth/neighbours.ts` scores them straight from the
guides' `companions`, `badNeighbours` and `otherNeighbours` (issue #82), one question per pair of guides. Nothing from
that run is checked in; its PROV record is the companion one in `src/data/companions/`, whose source ids match these.
