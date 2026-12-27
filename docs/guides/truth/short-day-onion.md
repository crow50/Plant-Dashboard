# short-day-onion: truth finding report

Made by `npm run truth -- short-day-onion` from `src/data/claims/short-day-onion.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 5a | 100% | ncsu-ac |  | only one source; the guide differs from the pick |
| zones.max | 11b | 10b | 100% | ncsu-ac |  | only one source; the guide differs from the pick |
| toxicity.people.status | none-found | reported | 100% | ncsu-ac |  | only one source; the guide differs from the pick |
| toxicity.pets.status | reported | reported | 100% | ncsu-ac, aspca-onion |  |  |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 5a. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Allium cepa** says 5a, weight 0.32. Listed zones 5a to 10b.

### zones.max

Guide: 11b. Pick: 10b. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Allium cepa** says 10b, weight 0.32. Listed zones 5a to 10b.

### toxicity.people.status

Guide: none-found. Pick: reported. only one source; the guide differs from the pick.

- **NC State Extension Gardener Plant Toolbox, Allium cepa** says reported, weight 0.32. Poisonous to humans, severity low.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| NC State Extension Gardener Plant Toolbox, Allium cepa | 0.8 | 0.4 | 0.32 | 1 | 0.32 | 1 |
| ASPCA Animal Poison Control, Onion | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
