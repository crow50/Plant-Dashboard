# natal-plum: truth finding report

Made by `npm run truth -- natal-plum` from `src/data/claims/natal-plum.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9b | 9b | 100% | ifas-fp108 |  | only one source |
| zones.max | 11b | 11b | 100% | ifas-fp108 |  | only one source |
| toxicity.people.status | reported | reported | 100% | ncsu-cm |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | aspca-np |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9b. only one source.

- **UF/IFAS, Carissa macrocarpa: Natal Plum (FP108)** says 9b, weight 1. USDA hardiness zones 9B through 11B.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **UF/IFAS, Carissa macrocarpa: Natal Plum (FP108)** says 11b, weight 1. USDA hardiness zones 9B through 11B.

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **NC State Extension Gardener Plant Toolbox, Carissa macrocarpa** says reported, weight 0.32. Poisonous to humans, severity low: the sap contains latex; the ripe fruit is edible.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **ASPCA Animal Poison Control, Natal Plum** says none-found, weight 0.28. Non-toxic to dogs, cats and horses.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Carissa macrocarpa: Natal Plum (FP108) | 1 | 1 | 1 | 1 | 1 | 0 |
| ASPCA Animal Poison Control, Natal Plum | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |
| NC State Extension Gardener Plant Toolbox, Carissa macrocarpa | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
