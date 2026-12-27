# mexican-tarragon: truth finding report

Made by `npm run truth -- mexican-tarragon` from `src/data/claims/mexican-tarragon.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8b | 8a | 100% | ncsu-tl |  | only one source; the guide differs from the pick |
| zones.max | 11b | 11b | 100% | ncsu-tl |  | only one source |
| spacing | 18 inches | 24 inches | 100% | ncsu-tl |  | only one source; the guide differs from the pick |
| toxicity.people.status | reported | reported | 100% | ifas-mt, ncsu-tl |  |  |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8b. Pick: 8a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Tagetes lucida** says 8a, weight 0.32. Listed zones 8a to 11b.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **NC State Extension Gardener Plant Toolbox, Tagetes lucida** says 11b, weight 0.32. Listed zones 8a to 11b.

### spacing

Guide: 18 inches. Pick: 24 inches. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Tagetes lucida** says 24 inches, weight 0.32. Planting space 12 in to 3 ft; midpoint recorded.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Tagetes lucida | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 1 |
| UF/IFAS Gardening Solutions, Mexican Tarragon | 1 | 1 | 1 | 1 | 1 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
