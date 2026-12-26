# jaboticaba: truth finding report

Made by `npm run truth -- jaboticaba` from `src/data/claims/jaboticaba.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 4 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 9b | 9a | 81% | ifas-hs1519 | ncsu-pcau (10a) | the guide differs from the pick |
| spacing | 120 inches | 120 inches | 100% | ifas-hs1519 |  | only one source |
| soilPh.min | 5 pH | 5 pH | 100% | ifas-hs1519 |  | only one source |
| soilPh.max | 6 pH | 6 pH | 100% | ifas-hs1519 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 9b. Pick: 9a. the guide differs from the pick.

- **UF/IFAS, Jaboticaba (Plinia cauliflora) growing in Florida (HS1519)** says 9a, weight 1. Thrives in USDA zones 9a to 11.
- **NC State Extension Gardener Plant Toolbox, Plinia cauliflora** says 10a (differs), weight 0.240012. Listed zones 10a to 12b.

### spacing

Guide: 120 inches. Pick: 120 inches. only one source.

- **UF/IFAS, Jaboticaba (Plinia cauliflora) growing in Florida (HS1519)** says 120 inches, weight 1. Space trees about 10 feet apart.

### soilPh.min

Guide: 5 pH. Pick: 5 pH. only one source.

- **UF/IFAS, Jaboticaba (Plinia cauliflora) growing in Florida (HS1519)** says 5 pH, weight 1. Prefers acidic soils, pH 5 to 6.

### soilPh.max

Guide: 6 pH. Pick: 6 pH. only one source.

- **UF/IFAS, Jaboticaba (Plinia cauliflora) growing in Florida (HS1519)** says 6 pH, weight 1. Prefers acidic soils, pH 5 to 6.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Jaboticaba (Plinia cauliflora) growing in Florida (HS1519) | 1 | 1 | 1 | 1 | 1 | 1 |
| NC State Extension Gardener Plant Toolbox, Plinia cauliflora | 0.8 | 0.4 | 0.32 | 0.750036 | 0.240012 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
