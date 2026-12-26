# strawberry: truth finding report

Made by `npm run truth -- strawberry` from `src/data/claims/strawberry.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 15 | 15.5 | 100% | s0 |  | only one source |
| plantingWindows.0.months | Oct | Oct | 100% | s0 |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | aspca2 |  | only one source |

## Flagged fields, for the reviewer first

### spacing

Guide: 15. Pick: 15.5. only one source.

- **UF/IFAS GCREC, University of Florida Strawberry Cultivars** says 15.5, weight 1. Note: in-row 15 to 16 in, 'Strawberry Festival'

### plantingWindows.0.months

Guide: Oct. Pick: Oct. only one source.

- **UF/IFAS GCREC, University of Florida Strawberry Cultivars** says Oct, weight 1. Note: October 10 to 20, 'Strawberry Festival'

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **ASPCA Animal Poison Control, Strawberry** says none-found, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS GCREC, University of Florida Strawberry Cultivars | 1 | 1 | 1 | 1 | 1 | 0 |
| ASPCA Animal Poison Control, Strawberry | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
