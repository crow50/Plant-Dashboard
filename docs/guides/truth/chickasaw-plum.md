# chickasaw-plum: truth finding report

Made by `npm run truth -- chickasaw-plum` from `src/data/claims/chickasaw-plum.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 7a | 5a | 50% | gs0 | blog1 (7a) | low support; the guide differs from the pick; a tie |
| zones.max | 9b | 10b | 50% | blog1 | gs0 (9b) | low support; the guide differs from the pick; a tie |

## Flagged fields, for the reviewer first

### zones.min

Guide: 7a. Pick: 5a. low support; the guide differs from the pick; a tie.

- **UF/IFAS Gardening Solutions, Chickasaw Plum** says 5a, weight 1.
- **UF/IFAS Extension Pasco County, Exploring Florida's Natives: Chickasaw Plum (2024)** says 7a (differs), weight 1.

### zones.max

Guide: 9b. Pick: 10b. low support; the guide differs from the pick; a tie.

- **UF/IFAS Gardening Solutions, Chickasaw Plum** says 9b (differs), weight 1.
- **UF/IFAS Extension Pasco County, Exploring Florida's Natives: Chickasaw Plum (2024)** says 10b, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Chickasaw Plum | 1 | 1 | 1 | 1 | 1 | 0 |
| UF/IFAS Extension Pasco County, Exploring Florida's Natives: Chickasaw Plum (2024) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
