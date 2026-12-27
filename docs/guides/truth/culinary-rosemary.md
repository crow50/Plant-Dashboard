# culinary-rosemary: truth finding report

Made by `npm run truth -- culinary-rosemary` from `src/data/claims/culinary-rosemary.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

10 fields, 5 flagged. Settled after 3 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 7a | 75% | tamu1 | ncsu2 (8a) | the guide differs from the pick |
| zones.max | 10b | 10b | 100% | ncsu2 |  | only one source |
| sun | full-sun | full-sun | 100% | gs0, tamu1, ncsu2 |  |  |
| soilPh.min | 6 | 6 | 100% | tamu1 |  | only one source |
| soilPh.max | 7 | 7 | 75% | tamu1 | ncsu2 (6) |  |
| spacing | 36 | 54 | 100% | ncsu2 |  | only one source; the guide differs from the pick |
| tasks.water.everyDays | 10 | 10 | 100% | tamu1, gs0, ncsu2 |  |  |
| tasks.feed.everyDays | 365 | 365 | 100% | tamu1 |  | only one source |
| toxicity.people.status | none-found | none-found | 100% | aspca4, ncsu2 |  |  |
| toxicity.pets.status | none-found | none-found | 100% | aspca4, ncsu2 |  |  |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 7a. the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Salvia rosmarinus** says 8a (differs), weight 0.106709.
- **Texas A&M AgriLife Extension, Easy Gardening Rosemary (EHT-039)** says 7a, weight 0.32. Note: "zone 7 and warmer"

### zones.max

Guide: 10b. Pick: 10b. only one source.

- **NC State Extension Gardener Plant Toolbox, Salvia rosmarinus** says 10b, weight 0.106709.

### soilPh.min

Guide: 6. Pick: 6. only one source.

- **Texas A&M AgriLife Extension, Easy Gardening Rosemary (EHT-039)** says 6, weight 0.32.

### spacing

Guide: 36. Pick: 54. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Salvia rosmarinus** says 54, weight 0.106709. Note: "3 to 6 ft spacing", midpoint

### tasks.feed.everyDays

Guide: 365. Pick: 365. only one source.

- **Texas A&M AgriLife Extension, Easy Gardening Rosemary (EHT-039)** says 365, weight 0.32. Note: once in early spring

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Rosemary | 1 | 1 | 1 | 1 | 1 | 2 |
| Texas A&M AgriLife Extension, Easy Gardening Rosemary (EHT-039) | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 4 |
| NC State Extension Gardener Plant Toolbox, Salvia rosmarinus | 0.8 | 0.4 | 0.32 | 0.333465 | 0.106709 | 6 |
| ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Rosemary | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
