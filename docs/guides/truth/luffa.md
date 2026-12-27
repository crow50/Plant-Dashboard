# luffa: truth finding report

Made by `npm run truth -- luffa` from `src/data/claims/luffa.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

5 fields, 5 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | ncsu-la |  | only one source |
| zones.max | 11b | 11b | 100% | ncsu-la |  | only one source |
| spacing | 36 inches | 36 inches | 100% | ifas-hs1285 |  | only one source |
| soilPh.min | 6 pH | 6 pH | 100% | ifas-hs1285 |  | only one source |
| soilPh.max | 6.8 pH | 6.5 pH | 100% | ifas-hs1285 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 8a. only one source.

- **NC State Extension Gardener Plant Toolbox, Luffa aegyptiaca** says 8a, weight 0.32. Listed zones 8a to 11b.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **NC State Extension Gardener Plant Toolbox, Luffa aegyptiaca** says 11b, weight 0.32. Listed zones 8a to 11b.

### spacing

Guide: 36 inches. Pick: 36 inches. only one source.

- **UF/IFAS, Angled Luffa (HS1285)** says 36 inches, weight 1. Plants usually 3 feet apart in rows 6 feet apart.

### soilPh.min

Guide: 6 pH. Pick: 6 pH. only one source.

- **UF/IFAS, Angled Luffa (HS1285)** says 6 pH, weight 1. Target soil pH of 6.0 to 6.5.

### soilPh.max

Guide: 6.8 pH. Pick: 6.5 pH. only one source.

- **UF/IFAS, Angled Luffa (HS1285)** says 6.5 pH, weight 1. Target soil pH of 6.0 to 6.5.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Angled Luffa (HS1285) | 1 | 1 | 1 | 1 | 1 | 0 |
| NC State Extension Gardener Plant Toolbox, Luffa aegyptiaca | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
