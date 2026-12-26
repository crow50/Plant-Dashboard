# pineapple-guava: truth finding report

Made by `npm run truth -- pineapple-guava` from `src/data/claims/pineapple-guava.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | gs0 |  | only one source |
| zones.max | 11b | 11b | 100% | gs0 |  | only one source |
| soilPh.min | 5.5 | 5.5 | 100% | ifas1 |  | only one source |
| soilPh.max | 7 | 7 | 100% | ifas1 |  | only one source |
| minTempF | 28 | 28 | 100% | gs0, ifas1 |  |  |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 8a. only one source.

- **UF/IFAS Gardening Solutions, Pineapple Guava** says 8a, weight 1.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **UF/IFAS Gardening Solutions, Pineapple Guava** says 11b, weight 1.

### soilPh.min

Guide: 5.5. Pick: 5.5. only one source.

- **UF/IFAS Ask IFAS HS1424, Growing Feijoa Fruit in Florida** says 5.5, weight 1.

### soilPh.max

Guide: 7. Pick: 7. only one source.

- **UF/IFAS Ask IFAS HS1424, Growing Feijoa Fruit in Florida** says 7, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Pineapple Guava | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Ask IFAS HS1424, Growing Feijoa Fruit in Florida | 1 | 1 | 1 | 1 | 1 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
