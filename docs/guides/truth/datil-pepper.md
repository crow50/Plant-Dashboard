# datil-pepper: truth finding report

Made by `npm run truth -- datil-pepper` from `src/data/claims/datil-pepper.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8b | 10a | 100% | ncsu-cc |  | only one source; the guide differs from the pick |
| zones.max | 11b | 11b | 100% | ncsu-cc |  | only one source |
| spacing | 24 inches | 24 inches | 100% | ncsu-cc |  | only one source |
| toxicity.pets.status | reported | reported | 100% | ifas-datil |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8b. Pick: 10a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Capsicum chinense** says 10a, weight 0.32. Listed zones 10a to 11b (perennial range).

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **NC State Extension Gardener Plant Toolbox, Capsicum chinense** says 11b, weight 0.32. Listed zones 10a to 11b.

### spacing

Guide: 24 inches. Pick: 24 inches. only one source.

- **NC State Extension Gardener Plant Toolbox, Capsicum chinense** says 24 inches, weight 0.32. Planting space 12 in to 3 ft; midpoint recorded.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **UF/IFAS Gardening Solutions, Datil Peppers** says reported, weight 1. Keep hot pepper plants away from areas easily reached by children and pets.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Capsicum chinense | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |
| UF/IFAS Gardening Solutions, Datil Peppers | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
