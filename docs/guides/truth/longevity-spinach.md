# longevity-spinach: truth finding report

Made by `npm run truth -- longevity-spinach` from `src/data/claims/longevity-spinach.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9b | 9 | 100% | ifas-ts |  | only one source; the guide differs from the pick |
| zones.max | 11b | 11 | 100% | ifas-ts |  | only one source; the guide differs from the pick |
| spacing | 21 inches | 21 inches | 100% | ifas-ts |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9. only one source; the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Tropical Spinaches** says 9, weight 1. Okinawa and longevity spinach grow best in zones 9 to 11.

### zones.max

Guide: 11b. Pick: 11. only one source; the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Tropical Spinaches** says 11, weight 1. Okinawa and longevity spinach grow best in zones 9 to 11.

### spacing

Guide: 21 inches. Pick: 21 inches. only one source.

- **UF/IFAS Gardening Solutions, Tropical Spinaches** says 21 inches, weight 1. Plants should be spaced 18 to 24 inches apart; midpoint recorded.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Tropical Spinaches | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
