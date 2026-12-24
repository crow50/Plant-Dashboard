# Barbados cherry guide (revision 1, draft): sources by claim, Dec 24 2026

Sources: UF/IFAS Extension St. Lucie County (2025).

| Claim | Agree | Differ | Kept |
|---|---|---|---|
| Zones: 9–11; damage below 30°F | St. Lucie | none | `zones: { min: 9a, max: 11b }`, `minTempF: 30` |
| Cultivars: 'Florida Sweet', 'B-17' | St. Lucie | none | Same |
| Crops: 3–5 per year; bruises easily | St. Lucie | none | Harvest every 5 days Apr–Nov |
| Pests: aphids, whiteflies, scales, nematodes, birds | St. Lucie | none | `aphids`, `scale-insects`, `nematodes`, `bird-damage` |
| Toxicity — people | St. Lucie: fine leaf hairs irritate skin | none | `reported` |
| Toxicity — pets | No ASPCA entry found | none | `none-found` |

Shaky points: relies on a single UF/IFAS county Extension post; no exact spacing given (120 in estimated); `whiteflies` and `leaffooted bugs` are not in `src/data/issues.yaml`.
