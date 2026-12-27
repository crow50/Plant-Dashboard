# low-chill-peach: truth finding report

Made by `npm run truth -- low-chill-peach` from `src/data/claims/low-chill-peach.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

2 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| chillHours | 150 | 237.5 | 0% |  | ifas1 (175), gs2 (300) | low support; the guide differs from the pick |
| toxicity.pets.status | reported | reported | 100% | aspca3 |  | only one source |

## Flagged fields, for the reviewer first

### chillHours

Guide: 150. Pick: 237.5. low support; the guide differs from the pick.

- **UF/IFAS Ask IFAS MG374/Cir1159, Florida Peach and Nectarine Varieties** says 175 (differs), weight 1. Note: 100 to 250 chill units, midpoint
- **UF/IFAS Gardening Solutions, Peaches** says 300 (differs), weight 1. Note: about 300 hours

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Peach** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Ask IFAS MG374/Cir1159, Florida Peach and Nectarine Varieties | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Gardening Solutions, Peaches | 1 | 1 | 1 | 1 | 1 | 1 |
| ASPCA Animal Poison Control, Peach | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
