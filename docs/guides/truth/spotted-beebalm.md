# spotted-beebalm: truth finding report

Made by `npm run truth -- spotted-beebalm` from `src/data/claims/spotted-beebalm.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 5 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 3a | 3a | 100% | ncsu-mp |  | only one source |
| zones.max | 9b | 8b | 100% | ncsu-mp |  | only one source; the guide differs from the pick |
| spacing | 18 inches | 24 inches | 100% | ncsu-mp |  | only one source; the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-mp |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-mp |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 3a. Pick: 3a. only one source.

- **NC State Extension Gardener Plant Toolbox, Monarda punctata** says 3a, weight 0.32. Listed zones 3a to 8b.

### zones.max

Guide: 9b. Pick: 8b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Monarda punctata** says 8b, weight 0.32. Listed zones 3a to 8b.

### spacing

Guide: 18 inches. Pick: 24 inches. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Monarda punctata** says 24 inches, weight 0.32. Planting space 12 in to 3 ft; midpoint recorded.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Monarda punctata** says none-found, weight 0.32. No poison tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Monarda punctata** says none-found, weight 0.32. No pet tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Monarda punctata | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
