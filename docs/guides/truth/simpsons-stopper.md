# simpsons-stopper: truth finding report

Made by `npm run truth -- simpsons-stopper` from `src/data/claims/simpsons-stopper.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8b | 8b | 100% | ifas-ss |  | only one source |
| spacing | 60 inches | 48 inches | 100% | ifas-ss |  | only one source; the guide differs from the pick |
| minTempF | 25 °F | 25 °F | 100% | ifas-ss |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8b. Pick: 8b. only one source.

- **UF/IFAS Gardening Solutions, Simpson's Stopper** says 8b, weight 1. Recommended for zones 8b to 11.

### spacing

Guide: 60 inches. Pick: 48 inches. only one source; the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Simpson's Stopper** says 48 inches, weight 1. Space hedge plants 3 to 5 feet apart; midpoint recorded.

### minTempF

Guide: 25 °F. Pick: 25 °F. only one source.

- **UF/IFAS Gardening Solutions, Simpson's Stopper** says 25 °F, weight 1. Cold hardy down to 25 F (maybe lower).

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Simpson's Stopper | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
