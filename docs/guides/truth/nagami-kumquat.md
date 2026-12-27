# nagami-kumquat: truth finding report

Made by `npm run truth -- nagami-kumquat` from `src/data/claims/nagami-kumquat.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 180 inches | 180 inches | 100% | ifas-citrus |  | only one source |
| soilPh.min | 6 pH | 6 pH | 100% | ifas-gulf |  | only one source |
| soilPh.max | 6.5 pH | 6.5 pH | 100% | ifas-gulf |  | only one source |

## Flagged fields, for the reviewer first

### spacing

Guide: 180 inches. Pick: 180 inches. only one source.

- **UF/IFAS Gardening Solutions, Citrus** says 180 inches, weight 1. Spacing should be a minimum of 15 feet between trees.

### soilPh.min

Guide: 6 pH. Pick: 6 pH. only one source.

- **UF/IFAS Extension Gulf County, Kumquat (2016)** says 6 pH, weight 1. Maintain soil pH between 6.0 and 6.5.

### soilPh.max

Guide: 6.5 pH. Pick: 6.5 pH. only one source.

- **UF/IFAS Extension Gulf County, Kumquat (2016)** says 6.5 pH, weight 1. Maintain soil pH between 6.0 and 6.5.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Citrus | 1 | 1 | 1 | 1 | 1 | 0 |
| UF/IFAS Extension Gulf County, Kumquat (2016) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
