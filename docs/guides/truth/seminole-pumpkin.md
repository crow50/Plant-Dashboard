# seminole-pumpkin: truth finding report

Made by `npm run truth -- seminole-pumpkin` from `src/data/claims/seminole-pumpkin.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 48 | 42 | 0% |  | gs0 (48), blog1 (36) | low support; the guide differs from the pick |
| plantingWindows.0.months | Mar, Apr, May, Jun | Feb, Mar, Apr | 33% | gs0 | blog1 (Mar, Apr, May, Jun), blog2 (Mar, Apr) | low support; the guide differs from the pick; a tie |
| minTempF | 32 | 32 | 100% | blog2 |  | only one source |

## Flagged fields, for the reviewer first

### spacing

Guide: 48. Pick: 42. low support; the guide differs from the pick.

- **UF/IFAS Gardening Solutions, Seminole Pumpkin** says 48 (differs), weight 1.
- **UF/IFAS Extension Hillsborough County, Growing Seminole Pumpkin in Florida** says 36 (differs), weight 1. Note: 3 ft mounds

### plantingWindows.0.months

Guide: Mar, Apr, May, Jun. Pick: Feb, Mar, Apr. low support; the guide differs from the pick; a tie.

- **UF/IFAS Gardening Solutions, Seminole Pumpkin** says Feb, Mar, Apr, weight 1. Note: north and central Florida
- **UF/IFAS Extension Hillsborough County, Growing Seminole Pumpkin in Florida** says Mar, Apr, May, Jun (differs), weight 1.
- **UF/IFAS Extension Polk County, Something to Talk About: Seminole Pumpkins!** says Mar, Apr (differs), weight 1. Note: optimal months

### minTempF

Guide: 32. Pick: 32. only one source.

- **UF/IFAS Extension Polk County, Something to Talk About: Seminole Pumpkins!** says 32, weight 1. Note: freezing weather not tolerated

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Seminole Pumpkin | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Hillsborough County, Growing Seminole Pumpkin in Florida | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Polk County, Something to Talk About: Seminole Pumpkins! | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
