# florida-coreopsis: truth finding report

Made by `npm run truth -- florida-coreopsis` from `src/data/claims/florida-coreopsis.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | ifas-fp142 |  | only one source |
| zones.max | 11b | 11b | 100% | ifas-fp142 |  | only one source |
| spacing | 12 inches | 15 inches | 100% | ifas-fp142 |  | only one source; the guide differs from the pick |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 8a. only one source.

- **UF/IFAS, Coreopsis leavenworthii: Leavenworth's Tickseed (FP142)** says 8a, weight 1. USDA zones 8A to 11A; 11B within the zone.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **UF/IFAS, Coreopsis leavenworthii: Leavenworth's Tickseed (FP142)** says 11b, weight 1. USDA zones 8A to 11A; 11B within the planting zone but not pictured.

### spacing

Guide: 12 inches. Pick: 15 inches. only one source; the guide differs from the pick.

- **UF/IFAS, Coreopsis leavenworthii: Leavenworth's Tickseed (FP142)** says 15 inches, weight 1. Space plants 12 to 18 inches apart; midpoint recorded.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Coreopsis leavenworthii: Leavenworth's Tickseed (FP142) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
