# cooking-plantain-horn: truth finding report

Made by `npm run truth -- cooking-plantain-horn` from `src/data/claims/cooking-plantain-horn.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

7 fields, 7 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9b | 9a | 100% | ncsu-musa |  | only one source; the guide differs from the pick |
| zones.max | 11b | 11b | 100% | ncsu-musa |  | only one source |
| spacing | 120 inches | 96 inches | 100% | ifas-mg040 |  | only one source; the guide differs from the pick |
| soilPh.min | 5.5 pH | 5.5 pH | 100% | ifas-mg040 |  | only one source |
| soilPh.max | 6.5 pH | 7 pH | 100% | ifas-mg040 |  | only one source; the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-musa |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-musa |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Musa x paradisiaca** says 9a, weight 0.32. Listed zones 9a to 11b.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **NC State Extension Gardener Plant Toolbox, Musa x paradisiaca** says 11b, weight 0.32. Listed zones 9a to 11b.

### spacing

Guide: 120 inches. Pick: 96 inches. only one source; the guide differs from the pick.

- **UF/IFAS, Banana Growing in the Florida Home Landscape (MG040)** says 96 inches, weight 1. Dwarf bananas as close as 8 ft from other dwarf bananas; 20 ft or more from other plants.

### soilPh.min

Guide: 5.5 pH. Pick: 5.5 pH. only one source.

- **UF/IFAS, Banana Growing in the Florida Home Landscape (MG040)** says 5.5 pH, weight 1. pH of 5.5 to 7.0.

### soilPh.max

Guide: 6.5 pH. Pick: 7 pH. only one source; the guide differs from the pick.

- **UF/IFAS, Banana Growing in the Florida Home Landscape (MG040)** says 7 pH, weight 1. pH of 5.5 to 7.0.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Musa x paradisiaca** says none-found, weight 0.32. No poison tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Musa x paradisiaca** says none-found, weight 0.32. No pet tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Musa x paradisiaca | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |
| UF/IFAS, Banana Growing in the Florida Home Landscape (MG040) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
