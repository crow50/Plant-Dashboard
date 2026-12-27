# sweet-basil: truth finding report

Made by `npm run truth -- sweet-basil` from `src/data/claims/sweet-basil.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

8 fields, 1 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| minTempF | 40 | 40 | 100% | gs0, clemson3 |  |  |
| sun | full-sun | full-sun | 100% | gs0, clemson3 |  |  |
| soilPh.min | 5.8 | 5.8 | 100% | ifas2, clemson3 |  |  |
| soilPh.max | 6.5 | 6.3 | 100% | ifas2, clemson3 |  |  |
| spacing | 10 | 10 | 89% | gs0 | clemson3 (24) |  |
| lifecycle | annual | annual | 100% | gs0 |  | only one source |
| toxicity.people.status | none-found | none-found | 100% | aspca4, ncsu5 |  |  |
| toxicity.pets.status | none-found | none-found | 100% | aspca4, ncsu5 |  |  |

## Flagged fields, for the reviewer first

### lifecycle

Guide: annual. Pick: annual. only one source.

- **UF/IFAS Gardening Solutions, Basil** says annual, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Basil | 1 | 1 | 1 | 1 | 1 | 3 |
| UF/IFAS, Florida Vegetable Gardening Guide (VH021) | 1 | 1 | 1 | 1 | 1 | 2 |
| Clemson HGIC, Basil | 0.8 | 0.4 | 0.32 | 0.375104 | 0.120033 | 5 |
| ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Basil | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 2 |
| NC State Extension Gardener Plant Toolbox, Ocimum basilicum | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
