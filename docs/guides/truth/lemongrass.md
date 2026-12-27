# lemongrass: truth finding report

Made by `npm run truth -- lemongrass` from `src/data/claims/lemongrass.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 1 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 10a | 10a | 100% | gs0, blog2 |  |  |
| zones.max | 11b | 11b | 100% | gs0, blog2 |  |  |
| toxicity.pets.status | reported | reported | 100% | aspca3 |  | only one source |

## Flagged fields, for the reviewer first

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Lemon Grass** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Lemongrass | 1 | 1 | 1 | 1 | 1 | 2 |
| UF/IFAS Extension Sarasota County, Low-Maintenance Landscaping Ornamental Grasses (2023) | 1 | 1 | 1 | 1 | 1 | 2 |
| ASPCA Animal Poison Control, Lemon Grass | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
