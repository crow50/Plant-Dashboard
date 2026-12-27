# greek-oregano: truth finding report

Made by `npm run truth -- greek-oregano` from `src/data/claims/greek-oregano.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

3 fields, 2 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 5a | 5a | 100% | ext2, blog1 |  |  |
| zones.max | 9b | 10b | 50% | ext2 | blog1 (9b) | low support; the guide differs from the pick; a tie |
| toxicity.pets.status | reported | reported | 100% | aspca3 |  | only one source |

## Flagged fields, for the reviewer first

### zones.max

Guide: 9b. Pick: 10b. low support; the guide differs from the pick; a tie.

- **UF/IFAS Extension Santa Rosa County, Oregano (2022)** says 10b, weight 1.
- **UF/IFAS Extension Pasco County, Spice Up Your Life: A Beginners Guide to Growing Oregano (2024)** says 9b (differs), weight 1.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Oregano** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Extension Pasco County, Spice Up Your Life: A Beginners Guide to Growing Oregano (2024) | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Santa Rosa County, Oregano (2022) | 1 | 1 | 1 | 1 | 1 | 1 |
| ASPCA Animal Poison Control, Oregano | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
