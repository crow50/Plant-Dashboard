# collards: truth finding report

Made by `npm run truth -- collards` from `src/data/claims/collards.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

7 fields, 6 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 6a | 6a | 100% | ncsu-bo |  | only one source |
| zones.max | 10b | 9b | 100% | ncsu-bo |  | only one source; the guide differs from the pick |
| spacing | 18 inches | 18 inches | 81% | ifas-collards | ncsu-bo (24 inches) |  |
| soilPh.min | 6 pH | 6 pH | 100% | tamu-hend |  | only one source |
| soilPh.max | 6.8 pH | 7.5 pH | 100% | tamu-hend |  | only one source; the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-bo |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-bo |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 6a. Pick: 6a. only one source.

- **NC State Extension Gardener Plant Toolbox, Brassica oleracea** says 6a, weight 0.240012. Listed zones 6a to 9b (the page covers North Carolina).

### zones.max

Guide: 10b. Pick: 9b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Brassica oleracea** says 9b, weight 0.240012. Listed zones 6a to 9b.

### soilPh.min

Guide: 6 pH. Pick: 6 pH. only one source.

- **Henderson County Master Gardeners (Texas A&M AgriLife Extension), Collard greens** says 6 pH, weight 0.32. pH between 6.0 and 7.5.

### soilPh.max

Guide: 6.8 pH. Pick: 7.5 pH. only one source; the guide differs from the pick.

- **Henderson County Master Gardeners (Texas A&M AgriLife Extension), Collard greens** says 7.5 pH, weight 0.32. pH between 6.0 and 7.5.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Brassica oleracea** says none-found, weight 0.240012. No poisonous-to-humans tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Brassica oleracea** says none-found, weight 0.240012. No problem-for-dogs, cats or horses tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Gardening Solutions, Collards | 1 | 1 | 1 | 1 | 1 | 1 |
| NC State Extension Gardener Plant Toolbox, Brassica oleracea | 0.8 | 0.4 | 0.32 | 0.750036 | 0.240012 | 1 |
| Henderson County Master Gardeners (Texas A&M AgriLife Extension), Collard greens | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
