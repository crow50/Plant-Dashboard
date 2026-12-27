# purple-passionfruit: truth finding report

Made by `npm run truth -- purple-passionfruit` from `src/data/claims/purple-passionfruit.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

1 fields, 1 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 10a | 10a | 50% | ifas1 | ifas0 (9b) | low support; a tie |

## Flagged fields, for the reviewer first

### zones.min

Guide: 10a. Pick: 10a. low support; a tie.

- **UF/IFAS Ask IFAS HS1406, The Passion Fruit in Florida** says 9b (differs), weight 1.
- **UF/IFAS Ask IFAS HS1467, The Emerging Passion Fruit Industry in Florida** says 10a, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Ask IFAS HS1406, The Passion Fruit in Florida | 1 | 1 | 1 | 1 | 1 | 0 |
| UF/IFAS Ask IFAS HS1467, The Emerging Passion Fruit Industry in Florida | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
