# flordahome-pear: truth finding report

Made by `npm run truth -- flordahome-pear` from `src/data/claims/flordahome-pear.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 5 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 4a | 100% | ncsu-pc |  | only one source; the guide differs from the pick |
| zones.max | 9b | 8b | 100% | ncsu-pc |  | only one source; the guide differs from the pick |
| spacing | 180 inches | 216 inches | 100% | ncsu-pc |  | only one source; the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-pc |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-pc |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 4a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Pyrus communis** says 4a, weight 0.32. Listed zones 4a to 8b (common pear, a cold-hardy species).

### zones.max

Guide: 9b. Pick: 8b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Pyrus communis** says 8b, weight 0.32. Listed zones 4a to 8b.

### spacing

Guide: 180 inches. Pick: 216 inches. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Pyrus communis** says 216 inches, weight 0.32. Planting space 12 to 24 ft; midpoint recorded.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Pyrus communis** says none-found, weight 0.32. No poison tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Pyrus communis** says none-found, weight 0.32. No pet tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Pyrus communis | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |
| UF/IFAS, Growing Pears in Florida (HS1393) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
