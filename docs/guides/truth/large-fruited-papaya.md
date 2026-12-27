# large-fruited-papaya: truth finding report

Made by `npm run truth -- large-fruited-papaya` from `src/data/claims/large-fruited-papaya.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

10 fields, 6 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| minTempF | 31 | 31 | 100% | gs1, ifas0 |  |  |
| zones.min | 9b | 9b | 100% | gs1 |  | only one source |
| zones.max | 11b | 11b | 100% | gs1 |  | only one source |
| soilPh.min | 4.5 | 4.5 | 95% | ifas0 | ctahr3 (6) |  |
| soilPh.max | 8 | 8 | 95% | ifas0 | ctahr3 (7) |  |
| spacing | 96 | 114 | 79% | ifas0 | tamu2 (108), ctahr3 (72) | the guide differs from the pick |
| tasks.water.everyDays | 2 | 3.5 | 100% | ifas0 |  | only one source; the guide differs from the pick |
| tasks.feed.everyDays | 14 | 14 | 79% | ifas0 | tamu2 (30), ctahr3 (30) |  |
| maxRate.amount | 2 | 2 | 100% | ifas0 |  | only one source |
| toxicity.people.status | reported | reported | 100% | medline4 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9b. only one source.

- **UF/IFAS Gardening Solutions, Papaya** says 9b, weight 1.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **UF/IFAS Gardening Solutions, Papaya** says 11b, weight 1.

### spacing

Guide: 96. Pick: 114. the guide differs from the pick.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 114, weight 1. Note: midpoint of 7 to 12 ft
- **Texas A&M AgriLife Extension, Papaya fact sheet** says 108 (differs), weight 0.214526. Note: midpoint of 8 to 10 ft
- **University of Hawaii, Commodity Fact Sheet PA-3(A) Papaya (1989)** says 72 (differs), weight 0.053449. Note: 5 to 7 ft, commercial

### tasks.water.everyDays

Guide: 2. Pick: 3.5. only one source; the guide differs from the pick.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 3.5, weight 1. Note: every 3 to 4 days, on loam

### maxRate.amount

Guide: 2. Pick: 2. only one source.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 2, weight 1.

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **MedlinePlus, Papaya** says reported, weight 0.12.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054) | 1 | 1 | 1 | 1 | 1 | 5 |
| UF/IFAS Gardening Solutions, Papaya | 1 | 1 | 1 | 1 | 1 | 1 |
| Texas A&M AgriLife Extension, Papaya fact sheet | 0.8 | 0.4 | 0.32 | 0.670393 | 0.214526 | 2 |
| University of Hawaii, Commodity Fact Sheet PA-3(A) Papaya (1989) | 0.3 | 0.4 | 0.12 | 0.445411 | 0.053449 | 4 |
| MedlinePlus, Papaya | 0.3 | 0.4 | 0.12 | 1 | 0.12 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
