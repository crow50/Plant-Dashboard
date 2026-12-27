# rabbiteye-blueberry: truth finding report

Made by `npm run truth -- rabbiteye-blueberry` from `src/data/claims/rabbiteye-blueberry.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 7a | 3a | 100% | ncsu-vv |  | only one source; the guide differs from the pick |
| zones.max | 9b | 8b | 100% | ncsu-vv |  | only one source; the guide differs from the pick |
| spacing | 120 inches | 120 inches | 81% | ifas-gs | ncsu-vv (108 inches) |  |
| soilPh.min | 4 pH | 4 pH | 100% | ifas-gs |  | only one source |
| soilPh.max | 5.5 pH | 5.5 pH | 100% | ifas-gs |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 7a. Pick: 3a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Vaccinium virgatum** says 3a, weight 0.240012. Listed zones 3a to 8b.

### zones.max

Guide: 9b. Pick: 8b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Vaccinium virgatum** says 8b, weight 0.240012. Listed zones 3a to 8b.

### soilPh.min

Guide: 4 pH. Pick: 4 pH. only one source.

- **UF/IFAS Gardening Solutions, Blueberry** says 4 pH, weight 1. Soil pH between 4 and 5.5.

### soilPh.max

Guide: 5.5 pH. Pick: 5.5 pH. only one source.

- **UF/IFAS Gardening Solutions, Blueberry** says 5.5 pH, weight 1. Soil pH between 4 and 5.5.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Blueberry | 1 | 1 | 1 | 1 | 1 | 1 |
| NC State Extension Gardener Plant Toolbox, Vaccinium virgatum | 0.8 | 0.4 | 0.32 | 0.750036 | 0.240012 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
