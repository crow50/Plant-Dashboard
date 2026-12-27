# aloe-vera: truth finding report

Made by `npm run truth -- aloe-vera` from `src/data/claims/aloe-vera.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

6 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| minTempF | 32 | 32 | 90% | ncsu0, ua8 | unf1 (25) |  |
| sun | full-sun | full-sun | 100% | ncsu0, unf1 |  |  |
| spacing | 24 | 24 | 100% | ncsu0 |  | only one source |
| tasks.feed.everyDays | 365 | 365 | 100% | ua8 |  | only one source |
| toxicity.people.status | reported | reported | 100% | nccih5 |  | only one source |
| toxicity.pets.status | reported | reported | 100% | aspca9, ncsu0 |  |  |

## Flagged fields, for the reviewer first

### spacing

Guide: 24. Pick: 24. only one source.

- **NC State Extension Gardener Plant Toolbox, Aloe vera** says 24, weight 0.32.

### tasks.feed.everyDays

Guide: 365. Pick: 365. only one source.

- **University of Arizona Cooperative Extension, Aloe Vera (Backyard Gardener, 2024)** says 365, weight 0.32. Note: one light spring feed

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **NIH National Center for Complementary and Integrative Health, Aloe vera** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Aloe vera | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 3 |
| University of North Florida Botanical Garden, Aloe vera | 0.3 | 0.4 | 0.12 | 0.600173 | 0.072021 | 2 |
| NIH National Center for Complementary and Integrative Health, Aloe vera | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |
| University of Arizona Cooperative Extension, Aloe Vera (Backyard Gardener, 2024) | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 1 |
| ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Barbados Aloe | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
