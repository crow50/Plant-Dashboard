# spanish-lavender: truth finding report

Made by `npm run truth -- spanish-lavender` from `src/data/claims/spanish-lavender.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 0 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | blog0, ncsu2 |  |  |
| zones.max | 11b | 11b | 84% | blog0 | ncsu2 (9b) |  |

## Flagged fields, for the reviewer first

None.
## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Extension Pasco County, Spice Up Your Life: A Beginners Guide to Growing Lavender | 1 | 1 | 1 | 1 | 1 | 2 |
| NC State Extension Gardener Plant Toolbox, Lavandula stoechas | 0.8 | 0.4 | 0.32 | 0.600058 | 0.192018 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
