# li-jujube: truth finding report

Made by `npm run truth -- li-jujube` from `src/data/claims/li-jujube.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 6a | 5 | 84% | ifas-hs1477 | ncsu-zj (6a) | the guide differs from the pick |
| zones.max | 10b | 10 | 84% | ifas-hs1477 | ncsu-zj (9b) | the guide differs from the pick |
| toxicity.people.status | none-found | none-found | 100% | ncsu-zj |  | only one source |
| toxicity.pets.status | none-found | none-found | 100% | ncsu-zj |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 6a. Pick: 5. the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Ziziphus jujuba** says 6a (differs), weight 0.192008. Listed zones 6a to 9b.
- **UF/IFAS, Jujube as a Florida Fruit Crop (HS1477)** says 5, weight 1. Reported to perform well in zones 5 to 10, best in 6 to 9.

### zones.max

Guide: 10b. Pick: 10. the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Ziziphus jujuba** says 9b (differs), weight 0.192008. Listed zones 6a to 9b.
- **UF/IFAS, Jujube as a Florida Fruit Crop (HS1477)** says 10, weight 1. Reported to perform well in zones 5 to 10, best in 6 to 9.

### toxicity.people.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Ziziphus jujuba** says none-found, weight 0.192008. No poison tag.

### toxicity.pets.status

Guide: none-found. Pick: none-found. only one source.

- **NC State Extension Gardener Plant Toolbox, Ziziphus jujuba** says none-found, weight 0.192008. No pet tag.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Jujube as a Florida Fruit Crop (HS1477) | 1 | 1 | 1 | 1 | 1 | 2 |
| NC State Extension Gardener Plant Toolbox, Ziziphus jujuba | 0.8 | 0.4 | 0.32 | 0.600026 | 0.192008 | 2 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
