# asian-persimmon: truth finding report

Made by `npm run truth -- asian-persimmon` from `src/data/claims/asian-persimmon.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| soilPh.min | 6 | 6 | 100% | ifas2 |  | only one source |
| soilPh.max | 7 | 7 | 100% | ifas2 |  | only one source |

## Flagged fields, for the reviewer first

### soilPh.min

Guide: 6. Pick: 6. only one source.

- **UF/IFAS Ask IFAS HS1389, Japanese Persimmon Production Areas and Suitability** says 6, weight 1.

### soilPh.max

Guide: 7. Pick: 7. only one source.

- **UF/IFAS Ask IFAS HS1389, Japanese Persimmon Production Areas and Suitability** says 7, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Ask IFAS HS1389, Japanese Persimmon Production Areas and Suitability | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
