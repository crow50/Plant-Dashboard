# blueberry: truth finding report

Made by `npm run truth -- blueberry` from `src/data/claims/blueberry.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

9 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| soilPh.min | 4 pH | 4 pH | 82% | ifas-mg359, ifas-gs (restates ifas-mg359) | uga-c946 (4.5 pH) |  |
| soilPh.max | 5.5 pH | 5.5 pH | 73% | ifas-mg359, ifas-gs (restates ifas-mg359) | uga-c946 (5.2 pH), clemson-hgic (6 pH) |  |
| spacing | 48 inches | 48 inches | 89% | ifas-mg359, ifas-gs (restates ifas-mg359), uga-c946 | clemson-hgic (54 inches) |  |
| minTempF | 28 °F | 28 °F | 100% | ncsu-freeze, msu-spring |  |  |
| tasks.water.byStage.dormant | 7 days between waterings | none |  |  |  | no source speaks to it |
| maxRate.amount | 3 oz per plant | 3 oz per plant | 82% | ifas-mg359 | uga-c946 (6 oz per plant) |  |
| tasks.harvest.everyDays | 6 days | 6 days | 100% | clemson-hgic |  | only one source |
| feed.timing | april-june-august-october | april-june-august-october | 73% | ifas-mg359, ifas-gs (restates ifas-mg359) | uga-c946 (at-bud-break), clemson-hgic (at-bud-break) |  |
| plantingWindows.0.months | Jan, Feb, Dec | Jan, Feb, Dec | 89% | ifas-mg359, ifas-gs (restates ifas-mg359), uga-c946 | clemson-hgic (Feb, Mar) |  |

## Flagged fields, for the reviewer first

### tasks.water.byStage.dormant

Guide: 7 days between waterings. Pick: none. no source speaks to it.

- Nothing to compare: the value in the guide rests on no recorded source.

### tasks.harvest.everyDays

Guide: 6 days. Pick: 6 days. only one source.

- **Clemson HGIC, Blueberry** says 6 days, weight 0.151526. Pick every 5 to 7 days (cross-check). Note: The midpoint of 5 to 7 days.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Blueberry Gardener's Guide (CIR1192/MG359) | 1 | 1 | 1 | 1 | 1 | 6 |
| UF/IFAS Gardening Solutions, Blueberries | 1 | 1 | 1 | 1 | 1 | 0 |
| UGA Extension, Home Garden Blueberries (Circular 946) | 0.8 | 0.7 | 0.56 | 0.385771 | 0.216032 | 6 |
| Clemson HGIC, Blueberry | 0.8 | 0.4 | 0.32 | 0.473518 | 0.151526 | 4 |
| NC State Extension, Blueberry Freeze Damage and Protection Measures | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 1 |
| MSU Extension, Critical Spring Temperatures for Blueberry | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
