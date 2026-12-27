# lychee: truth finding report

Made by `npm run truth -- lychee` from `src/data/claims/lychee.claims.yaml` and `src/data/claims/truth.config.yaml`. Do not edit it by hand: run it again.
It tells the reviewer where the sources disagree. It never sets a stamp, and a flagged field does not block one (issue #106).

10 fields, 7 flagged. Settled after 3 rounds.

## Fields

| Field | Guide | Pick | Support | Agree | Differ | Flags |
|---|---|---|---|---|---|---|
| zones.min | 10a | 10a | 100% | gs1 |  | only one source |
| zones.max | 11b | 11b | 100% | gs1 |  | only one source |
| minTempF | 32 | 32 | 100% | ifas0, ucanr3 |  |  |
| chillHours | 100 | 150 | 100% | ucanr3 |  | only one source; the guide differs from the pick |
| soilPh.min | 5 | 5 | 92% | ifas0, ctahr2 | ucanr3 (6) |  |
| soilPh.max | 6.5 | 5.5 | 56% | ctahr2 | ucanr3 (7.5) | low support; the guide differs from the pick |
| spacing | 300 | 300 | 62% | gs1, ucanr3 | ifas0 (330), ctahr2 (324) |  |
| tasks.feed.everyDays | 56 | 56 | 100% | ifas0 |  | only one source |
| maxRate.amount | 3 | 3 | 100% | ifas0 |  | only one source |
| toxicity.people.status | reported | reported | 100% | pmc4 |  | only one source |

## Flagged fields, for the reviewer first

### zones.min

Guide: 10a. Pick: 10a. only one source.

- **UF/IFAS Gardening Solutions, Lychee** says 10a, weight 1.

### zones.max

Guide: 11b. Pick: 11b. only one source.

- **UF/IFAS Gardening Solutions, Lychee** says 11b, weight 1.

### chillHours

Guide: 100. Pick: 150. only one source; the guide differs from the pick.

- **UC Cooperative Extension Ventura County, Lychee** says 150, weight 0.056772. Note: 100 to 200 chill hours

### soilPh.max

Guide: 6.5. Pick: 5.5. low support; the guide differs from the pick.

- **University of Hawaii CTAHR, Growing Lychee in Hawaii (F&N-2)** says 5.5, weight 0.071339.
- **UC Cooperative Extension Ventura County, Lychee** says 7.5 (differs), weight 0.056772.

### tasks.feed.everyDays

Guide: 56. Pick: 56. only one source.

- **UF/IFAS, Lychee Growing in the Florida Home Landscape (MG051)** says 56, weight 0.580973. Note: every 8 weeks while young

### maxRate.amount

Guide: 3. Pick: 3. only one source.

- **UF/IFAS, Lychee Growing in the Florida Home Landscape (MG051)** says 3, weight 0.580973.

### toxicity.people.status

Guide: reported. Pick: reported. only one source.

- **Spencer, Palmer and Mazumder, Emerging Infectious Diseases 21(5), 2015: Probable toxic cause for suspected lychee-linked viral encephalitis** says reported, weight 0.28.

## Sources after the run

A source that keeps landing away from the picks loses weight; one that speaks to few fields stays near its prior.

| Source | Tier | Region fit | Prior | Reliability | Weight | Fields counted |
|---|---|---|---|---|---|---|
| UF/IFAS, Lychee Growing in the Florida Home Landscape (MG051) | 1 | 1 | 1 | 0.580973 | 0.580973 | 3 |
| UF/IFAS Gardening Solutions, Lychee | 1 | 1 | 1 | 1 | 1 | 1 |
| University of Hawaii CTAHR, Growing Lychee in Hawaii (F&N-2) | 0.3 | 0.4 | 0.12 | 0.594492 | 0.071339 | 3 |
| UC Cooperative Extension Ventura County, Lychee | 0.3 | 0.4 | 0.12 | 0.473101 | 0.056772 | 4 |
| Spencer, Palmer and Mazumder, Emerging Infectious Diseases 21(5), 2015: Probable toxic cause for suspected lychee-linked viral encephalitis | 0.7 | 0.4 | 0.28 | 1 | 0.28 | 0 |

## How to read it

- **Pick** is what the weighted sources say: the weighted median for numbers, the heaviest vote for a choice or a set of months.
- **Support** is the share of the weight that agrees with the pick. Numbers within 5% of the pick agree.
- **Flags:** support under 60%, only one source, no source, a tie, or a guide value other than the pick. The numbers behind the weights are in `truth.config.yaml`.
- A source that restates another (declared by hand in the claims file) counts once where both speak.
- The picks are not the guide. A person decides what the guide says and sets the stamp.
