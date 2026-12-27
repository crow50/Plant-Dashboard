# pecan: truth finding report

Made by `npm run truth -- pecan` from `src/data/claims/pecan.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 5b | 5b | 100% | gs0 |  | only one source |
| zones.max | 9a | 9a | 100% | gs0 |  | only one source |
| toxicity.pets.status | reported | reported | 100% | aspca2 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 5b. Pick: 5b. only one source.

- **UF/IFAS Gardening Solutions, Pecan** says 5b, weight 1.

### zones.max

Guide: 9a. Pick: 9a. only one source.

- **UF/IFAS Gardening Solutions, Pecan** says 9a, weight 1.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA, People Foods to Avoid Feeding Your Pets** says reported, weight 0.28. Note: the nuts: high in fat

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Pecan | 1 | 1 | 1 | 1 | 1 | 0 |
| ASPCA, People Foods to Avoid Feeding Your Pets | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
