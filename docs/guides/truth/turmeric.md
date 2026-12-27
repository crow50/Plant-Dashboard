# turmeric: truth finding report

Made by `npm run truth -- turmeric` from `src/data/claims/turmeric.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

1 fields, 1 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 15 inches | 15 inches | 100% | uf-gardening-solutions |  | only one source |

## Flagged fields, for the reviewer first

### spacing

Guide: 15 inches. Pick: 15 inches. only one source.

- **UF/IFAS Gardening Solutions, Turmeric (read 2026-12-27)** says 15 inches, weight 1. Space them 15 inches in the row and 15 inches between the row.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Turmeric (read 2026-12-27) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
