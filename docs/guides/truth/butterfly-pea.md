# butterfly-pea: truth finding report

Made by `npm run truth -- butterfly-pea` from `src/data/claims/butterfly-pea.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

1 fields, 1 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| toxicity.people.status | reported | reported | 100% | hk-atlas |  | only one source |

## Flagged fields, for the reviewer first

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **Hospital Authority Toxicology Reference Laboratory, Atlas of Poisonous Plants in Hong Kong: Clitoria ternatea** says reported, weight 0.12. Poisonous parts: roots and seeds; nausea, vomiting and diarrhoea.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| Hospital Authority Toxicology Reference Laboratory, Atlas of Poisonous Plants in Hong Kong: Clitoria ternatea | 0.3 | 0.4 | 0.12 | 1 | 0.12 | 0 |
| UF/IFAS Gardening Solutions, Butterfly Pea | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
