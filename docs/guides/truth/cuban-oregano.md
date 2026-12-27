# cuban-oregano: truth finding report

Made by `npm run truth -- cuban-oregano` from `src/data/claims/cuban-oregano.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 5 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9b | 9a | 100% | ncsu-ca |  | only one source; the guide differs from the pick |
| zones.max | 11b | 11b | 100% | ncsu-ca |  | only one source |
| spacing | 24 inches | 24 inches | 100% | ncsu-ca |  | only one source |
| toxicity.people.status | none-found | none-found | 100% | ncsu-ca |  | only one source |
| toxicity.pets.status | reported | reported | 100% | aspca-st |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Coleus amboinicus** says 9a, weight 0.32. Listed zones 9a to 11b.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **NC State Extension Gardener Plant Toolbox, Coleus amboinicus** says 11b, weight 0.32. Listed zones 9a to 11b.

### spacing

Guide: 24 inches. Pick: 24 inches. only one source.

- **NC State Extension Gardener Plant Toolbox, Coleus amboinicus** says 24 inches, weight 0.32. Width 1 to 3 ft; midpoint recorded.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Coleus amboinicus** says none-found, weight 0.32. No poison tag.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Spanish Thyme** says reported, weight 0.28. Toxic to dogs, cats and horses; essential oils.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| ASPCA Animal Poison Control, Spanish Thyme | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |
| NC State Extension Gardener Plant Toolbox, Coleus amboinicus | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
