# blackberry: truth finding report

Made by `npm run truth -- blackberry` from `src/data/claims/blackberry.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| soilPh.min | 6 | 5.25 | 0% |  | clemson3 (6), tamu4 (4.5) | low support; the guide differs from the pick |
| soilPh.max | 6.5 | 7 | 0% |  | clemson3 (6.5), tamu4 (7.5) | low support; the guide differs from the pick |

## Flagged fields, for the reviewer first

### soilPh.min

Guide: 6. Pick: 5.25. low support; the guide differs from the pick.

- **Clemson HGIC, Blackberry** says 6 (differs), weight 0.32.
- **Texas A&M AgriLife Extension, Blackberries (2015)** says 4.5 (differs), weight 0.32.

### soilPh.max

Guide: 6.5. Pick: 7. low support; the guide differs from the pick.

- **Clemson HGIC, Blackberry** says 6.5 (differs), weight 0.32.
- **Texas A&M AgriLife Extension, Blackberries (2015)** says 7.5 (differs), weight 0.32.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| Clemson HGIC, Blackberry | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 2 |
| Texas A&M AgriLife Extension, Blackberries (2015) | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
