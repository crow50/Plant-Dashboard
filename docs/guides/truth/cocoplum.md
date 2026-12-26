# cocoplum: truth finding report

Made by `npm run truth -- cocoplum` from `src/data/claims/cocoplum.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 10a | 10a | 100% | ifas-gs |  | only one source |
| zones.max | 12b | 12b | 100% | ifas-gs |  | only one source |
| spacing | 42 inches | 43 inches | 100% | ifas-gs |  | only one source |
| toxicity.people.status | none-found | none-found | 100% | ifas-ep553 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 10a. Pick: 10a. only one source.

- **UF/IFAS Gardening Solutions, Cocoplum** says 10a, weight 1. Zones 10A to 12B, surviving in protected sites in 9B.

### zones.max

Guide: 12b. Pick: 12b. only one source.

- **UF/IFAS Gardening Solutions, Cocoplum** says 12b, weight 1. Zones 10A to 12B.

### spacing

Guide: 42 inches. Pick: 43 inches. only one source.

- **UF/IFAS Gardening Solutions, Cocoplum** says 43 inches, weight 1. Hedge spacing 36 to 50 inches; midpoint recorded.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **UF/IFAS, Chrysobalanus icaco, cocoplum (EP553)** says none-found, weight 1. Human hazards: none.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Cocoplum | 1 | 1 | 1 | 1 | 1 | 0 |
| UF/IFAS, Chrysobalanus icaco, cocoplum (EP553) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
