# mexican-sunflower: truth finding report

Made by `npm run truth -- mexican-sunflower` from `src/data/claims/mexican-sunflower.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

4 fields, 3 flagged. Settled after 2 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 8a | 8a | 100% | s0 |  | only one source |
| zones.max | 10b | 10b | 100% | s0 |  | only one source |
| sun | full-sun | full-sun | 100% | s0 |  | only one source |
| lifecycle | annual | annual | 100% | s0, blog1, blog2 |  |  |

## Flagged fields, for the reviewer first

### zones.min

Guide: 8a. Pick: 8a. only one source.

- **UF/IFAS Florida-Friendly Butterfly Gardens, Mexican Sunflower (Tithonia rotundifolia) plant details** says 8a, weight 1.

### zones.max

Guide: 10b. Pick: 10b. only one source.

- **UF/IFAS Florida-Friendly Butterfly Gardens, Mexican Sunflower (Tithonia rotundifolia) plant details** says 10b, weight 1.

### sun

Guide: full-sun. Pick: full-sun. only one source.

- **UF/IFAS Florida-Friendly Butterfly Gardens, Mexican Sunflower (Tithonia rotundifolia) plant details** says full-sun, weight 1.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS Florida-Friendly Butterfly Gardens, Mexican Sunflower (Tithonia rotundifolia) plant details | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Wakulla County, Spice Up the Butterfly Garden with Mexican Sunflower (2021) | 1 | 1 | 1 | 1 | 1 | 1 |
| UF/IFAS Extension Charlotte County, Tithonia — a sippy cup for butterflies (2024) | 1 | 1 | 1 | 1 | 1 | 1 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
