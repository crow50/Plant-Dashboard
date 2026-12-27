# mango-glenn: truth finding report

Made by `npm run truth -- mango-glenn` from `src/data/claims/mango-glenn.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 10a | 10a | 100% | ifas-mango |  | only one source |
| spacing | 240 inches | 315 inches | 100% | ifas-mango, ifas-sarasota |  | the guide differs from the pick |

## Flagged fields, for the reviewer first

### zones.min

Guide: 10a. Pick: 10a. only one source.

- **UF/IFAS Gardening Solutions, Mango** says 10a, weight 1. Grows in USDA Hardiness Zones 10A through 11.

### spacing

Guide: 240 inches. Pick: 315 inches. the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Mango** says 300 inches, weight 1. Leave 20 to 30 feet between the tree and buildings, power lines or other trees; midpoint recorded.
- **UF/IFAS Extension Sarasota County, Summer Mango Mania (2025)** says 330 inches, weight 1. Standard mangos need about 25 to 30 feet of space; midpoint recorded.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Mango | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Sarasota County, Summer Mango Mania (2025) | 1 | 1 | 1 | 1 | 1 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
