# solo-papaya: truth finding report

Made by `npm run truth -- solo-papaya` from `src/data/claims/solo-papaya.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 96 inches | 102 inches | 100% | ifas-mg054 |  | only one source; the guide differs from the pick |
| soilPh.min | 6 pH | 4.5 pH | 100% | ifas-mg054 |  | only one source; the guide differs from the pick |
| soilPh.max | 6.5 pH | 8 pH | 100% | ifas-mg054 |  | only one source; the guide differs from the pick |

## Flagged fields, for the reviewer first

### spacing

Guide: 96 inches. Pick: 102 inches. only one source; the guide differs from the pick.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 102 inches, weight 1. Plant at least 7 to 10 ft from other plants, buildings and power lines; midpoint recorded.

### soilPh.min

Guide: 6 pH. Pick: 4.5 pH. only one source; the guide differs from the pick.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 4.5 pH, weight 1. Plants do well in sands, loams and rocky soils at pH 4.5 to 8.0.

### soilPh.max

Guide: 6.5 pH. Pick: 8 pH. only one source; the guide differs from the pick.

- **UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054)** says 8 pH, weight 1. pH 4.5 to 8.0.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Papaya Growing in the Florida Home Landscape (MG054) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
