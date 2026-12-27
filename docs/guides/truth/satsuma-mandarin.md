# satsuma-mandarin: truth finding report

Made by `npm run truth -- satsuma-mandarin` from `src/data/claims/satsuma-mandarin.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | ext1 |  | only one source |
| zones.max | 10b | 10b | 100% | ext1 |  | only one source |
| spacing | 180 | 210 | 100% | ext1 |  | only one source; the guide differs from the pick |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 8a. only one source.

- **UF/IFAS Extension Santa Rosa County, Satsuma Mandarin** says 8a, weight 1.

### zones.max

Guide: 10b. Pick: 10b. only one source.

- **UF/IFAS Extension Santa Rosa County, Satsuma Mandarin** says 10b, weight 1.

### spacing

Guide: 180. Pick: 210. only one source; the guide differs from the pick.

- **UF/IFAS Extension Santa Rosa County, Satsuma Mandarin** says 210, weight 1. Note: 15 to 20 ft, midpoint

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Extension Santa Rosa County, Satsuma Mandarin | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
