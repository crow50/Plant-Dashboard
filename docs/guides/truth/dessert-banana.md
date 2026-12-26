# dessert-banana: truth finding report

Made by `npm run truth -- dessert-banana` from `src/data/claims/dessert-banana.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

10 fields, 2 flagged. Settled after 3 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| soilPh.min | 5.5 | 5.5 | 100% | ifas0, ctahr5 |  |  |
| soilPh.max | 7 | 7 | 89% | ifas0 | ctahr5 (6.5) |  |
| sun | full-sun | full-sun | 100% | ifas0, gs2, tamu4 |  |  |
| spacing | 120 | 120 | 64% | ifas0 | ctahr5 (108), tamu4 (108) |  |
| minTempF | 32 | 32 | 100% | ifas0, tamu4, gs2 |  |  |
| plantingWindows.0.months | Mar, Apr, May | Mar, Apr, May | 100% | ifas0 |  | only one source |
| tasks.feed.everyDays | 60 | 60 | 98% | ifas0, gs2, s3 | ctahr5 (120) |  |
| maxRate.amount | 4 | 5 | 70% | gs2 | ifas0 (4) | the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | aspca6, ncsu7 |  |  |
| toxicity.pets.status | none-found | none-found | 100% | aspca6, ncsu7 |  |  |

## Flagged fields, for the reviewer first

### plantingWindows.0.months

Guide: Mar, Apr, May. Pick: Mar, Apr, May. only one source.

- **UF/IFAS, Banana Growing in the Florida Home Landscape (MG040)** says Mar, Apr, May, weight 0.432285. Note: written for South Florida

### maxRate.amount

Guide: 4. Pick: 5. the guide differs from the pick.

- **UF/IFAS, Banana Growing in the Florida Home Landscape (MG040)** says 4 (differs), weight 0.432285. Note: 3 to 4 lb; top taken
- **UF/IFAS Gardening Solutions, Bananas** says 5, weight 1. Note: up to 5 lb

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Banana Growing in the Florida Home Landscape (MG040) | 1 | 1 | 1 | 0.432285 | 0.432285 | 7 |
| UF/IFAS Gardening Solutions, Bananas | 1 | 1 | 1 | 1 | 1 | 4 |
| UF/IFAS Northwest District Extension, bananas after a freeze | 1 | 1 | 1 | 1 | 1 | 1 |
| Texas A&M AgriLife Extension, Banana fact sheet | 0.8 | 0.4 | 0.32 | 0.59449 | 0.190237 | 3 |
| University of Hawaii CTAHR, Banana general information | 0.3 | 0.4 | 0.12 | 0.462909 | 0.055549 | 4 |
| ASPCA Animal Poison Control, Toxic and Non-toxic Plants, Edible Banana | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 2 |
| NC State Extension Gardener Plant Toolbox, Musa acuminata | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
