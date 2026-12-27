# bay-laurel: truth finding report

Made by `npm run truth -- bay-laurel` from `src/data/claims/bay-laurel.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8b | 8b | 100% | ncsu-laurus |  | only one source |
| zones.max | 10b | 10b | 100% | ncsu-laurus |  | only one source |
| toxicity.people.status | reported | reported | 100% | ncsu-laurus |  | only one source |
| toxicity.pets.status | reported | reported | 100% | aspca-bay |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8b. Pick: 8b. only one source.

- **NC State Extension Gardener Plant Toolbox, Laurus nobilis** says 8b, weight 0.32. Listed zones 8b, 9a, 9b, 10a, 10b.

### zones.max

Guide: 10b. Pick: 10b. only one source.

- **NC State Extension Gardener Plant Toolbox, Laurus nobilis** says 10b, weight 0.32. Listed zones 8b to 10b.

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **NC State Extension Gardener Plant Toolbox, Laurus nobilis** says reported, weight 0.32. Poisonous to humans, low severity (vomiting, diarrhoea).

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Bay Laurel** says reported, weight 0.28. Toxic to dogs, cats and horses (eugenol).

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Laurus nobilis | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |
| ASPCA Animal Poison Control, Bay Laurel | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
