# Lemongrass guide (revision 1, draft): sources by claim, Dec 24 2026

Sources: UF/IFAS Gardening Solutions (GS), UF/IFAS Extension Nassau County (2017), UF/IFAS
Extension Sarasota County (2023), ASPCA Animal Poison Control (Lemon Grass).

| Claim | Agree | Differ | Kept |
|---|---|---|---|
| Size: clumping grass | GS: up to 6 ft tall, 4 ft wide | Sarasota: 3–4 ft tall | 36 in spacing; height range 3–6 ft in prose |
| Hardiness zones | Sarasota: 10–11 | Nassau recommends planting after frost in North FL | `zones: { min: 10a, max: 11b }` with Zone 9b dieback/mulch warning |
| Sun: full sun to part sun | GS, Sarasota | none | Full sun |
| Soil: moist, rich, well-drained loam; avoid waterlogging | Nassau, Sarasota | none | Same; `root-rot` risk |
| Propagation: division or grocery stalks rooted ~2 weeks | Nassau | GS omits timing | Division, Mar–May |
| Feeding: heavy nitrogen Jun–Sep | Nassau | GS/Sarasota omit schedule | `feederClass: heavy`, monthly Jun–Sep |
| Harvest: stalks >= 1/2 in thick at ground level | GS (ground level), Nassau (1/2 in) | none | Same |
| Toxicity — people | none-found | none | `none-found` |
| Toxicity — pets | ASPCA: *Cymbopogon citratus* toxic to dogs, cats, horses | Prompt assumed safe around dogs in small amounts | `reported` for dogs, cats, horses per ASPCA |

Shaky points: **Zone 9b edge** — Sarasota County lists zones 10–11 while Nassau grows it in North
Florida after frost; **pet toxicity conflict** — ASPCA explicitly lists *Cymbopogon citratus* as
toxic to dogs, cats, and horses, overriding the informal note that small amounts are safe; no exact
lethal `minTempF` is given by UF/IFAS sources.
