# gulf-plum: truth finding report

Made by `npm run truth -- gulf-plum` from `src/data/claims/gulf-plum.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| spacing | 180 inches | 192 inches | 100% | ifas-hs250 |  | only one source; the guide differs from the pick |
| soilPh.min | 5.5 pH | 5.5 pH | 100% | ifas-hs250 |  | only one source |
| soilPh.max | 6.5 pH | 6.5 pH | 100% | ifas-hs250 |  | only one source |
| toxicity.pets.status | reported | reported | 100% | aspca-plum |  | only one source |

## Flagged fields, for the reviewer first

### spacing

Guide: 180 inches. Pick: 192 inches. only one source; the guide differs from the pick.

- **UF/IFAS, Low-Chill Plums for Florida (HS250)** says 192 inches, weight 1. 145 to 201 trees per acre, about 17 to 15 ft; midpoint recorded.

### soilPh.min

Guide: 5.5 pH. Pick: 5.5 pH. only one source.

- **UF/IFAS, Low-Chill Plums for Florida (HS250)** says 5.5 pH, weight 1. Plums grow well at soil pH 5.5 to 6.5.

### soilPh.max

Guide: 6.5 pH. Pick: 6.5 pH. only one source.

- **UF/IFAS, Low-Chill Plums for Florida (HS250)** says 6.5 pH, weight 1. Plums grow well at soil pH 5.5 to 6.5.

### toxicity.pets.status

Guide: reported. Pick: reported. only one source.

- **ASPCA Animal Poison Control, Plum** says reported, weight 0.28. Plum (Prunus domestica): toxic to dogs, cats and horses.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| ASPCA Animal Poison Control, Plum | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |
| UF/IFAS, Low-Chill Plums for Florida (HS250) | 1 | 1 | 1 | 1 | 1 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
