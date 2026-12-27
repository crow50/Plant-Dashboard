# sunn-hemp: truth finding report

Made by `npm run truth -- sunn-hemp` from `src/data/claims/sunn-hemp.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 6a | 100% | ncsu-cj |  | only one source; the guide differs from the pick |
| zones.max | 11b | 10b | 100% | ncsu-cj |  | only one source; the guide differs from the pick |
| spacing | 6 inches | 6 inches | 100% | ncsu-cj |  | only one source |
| toxicity.people.status | reported | reported | 100% | ncsu-cj |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 6a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Crotalaria juncea** says 6a, weight 0.32. Listed zones 6a to 10b.

### zones.max

Guide: 11b. Pick: 10b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Crotalaria juncea** says 10b, weight 0.32. Listed zones 6a to 10b.

### spacing

Guide: 6 inches. Pick: 6 inches. only one source.

- **NC State Extension Gardener Plant Toolbox, Crotalaria juncea** says 6 inches, weight 0.32. Planting space less than 12 inches.

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **NC State Extension Gardener Plant Toolbox, Crotalaria juncea** says reported, weight 0.32. Poisonous to humans, severity medium: large numbers of seeds can damage the liver, lungs, heart and nervous system; pyrrolizidine alkaloids.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Crotalaria juncea | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
