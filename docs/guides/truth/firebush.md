# firebush: truth finding report

Made by `npm run truth -- firebush` from `src/data/claims/firebush.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9a | 8 | 84% | ifas-gs | ncsu-hp (9a) | the guide differs from the pick |
| zones.max | 11b | 11 | 84% | ifas-gs | ncsu-hp (10b) | the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-hp |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-hp |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9a. Pick: 8. the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Firebush** says 8, weight 1. USDA Zones 8 to 11.
- **NC State Extension Gardener Plant Toolbox, Hamelia patens** says 9a (differs), weight 0.192008. Listed zones 9a to 10b.

### zones.max

Guide: 11b. Pick: 11. the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Firebush** says 11, weight 1. USDA Zones 8 to 11.
- **NC State Extension Gardener Plant Toolbox, Hamelia patens** says 10b (differs), weight 0.192008. Listed zones 9a to 10b.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Hamelia patens** says none-found, weight 0.192008. No poison tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Hamelia patens** says none-found, weight 0.192008. No pet tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Firebush | 1 | 1 | 1 | 1 | 1 | 2 |
| NC State Extension Gardener Plant Toolbox, Hamelia patens | 0.8 | 0.4 | 0.32 | 0.600026 | 0.192008 | 2 |
| UF/IFAS, Hamelia patens: Firebush (FP237) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
