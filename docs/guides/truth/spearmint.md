# spearmint: truth finding report

Made by `npm run truth -- spearmint` from `src/data/claims/spearmint.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| soilPh.min | 6 | 6 | 100% | ncsu2 |  | only one source |
| soilPh.max | 7 | 8 | 100% | ncsu2 |  | only one source; the guide differs from the pick |
| toxicity.pets.status | reported | reported | 100% | aspca5 |  | only one source |

## Flagged fields, for the reviewer first

### soilPh.min

Guide: 6. Pick: 6. only one source.

- **NC State Extension Gardener Plant Toolbox, Mentha spicata** says 6, weight 0.32.

### soilPh.max

Guide: 7. Pick: 8. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Mentha spicata** says 8, weight 0.32.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Mint** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Mentha spicata | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |
| ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Mint | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
