# Pineapple guide (revision 1, draft): sources by claim, Dec 24 2026

Sources: UF/IFAS Gardening Solutions (GS), UF/IFAS Ask IFAS FP039 (*Ananas comosus*: Pineapple).

| Claim | Agree | Differ | Kept |
|---|---|---|---|
| Size & spacing: 3–6 ft high/wide; 36–60 in spacing | GS (size), FP039 (spacing) | none | 48 in spacing |
| Zones: 10a–11b | FP039 | Cold-tolerant 'Florida Special' handles mid-30s°F | `zones: { min: 10a, max: 11b }` with Zone 9b frost-cloth warning |
| Lethal cold: below 28°F kills plant | GS | FP039 notes 'Florida Special' mid-30s°F tolerance | `minTempF: 28` |
| Growth temp range: <60°F or >90°F slows growth | GS | none | Noted in advisory |
| Propagation: crown, pup, or ratoon 3–4 in deep | GS | none | Offset Mar–May |
| Maturity & fruiting: 14–18 mo mature (70–80 leaves), 18–32 mo to fruit | GS | none | Same |
| Pests/diseases: root rot, nematodes, scale, mealybugs | GS | none | `root-rot`, `nematodes`, `scale-insects`, `mealybugs` |
| Toxicity — people | FP039: low toxic severity (contact dermatitis: bromelain, ethyl acrylate, calcium oxalate crystals) | none | `reported` |
| Toxicity — pets | FP039 irritant compounds + spiny leaves | ASPCA has no *Ananas* entry | `reported` for dogs, cats, horses |

Shaky points: **Zone 9b edge** — FP039 lists zones 10a–11b and GS notes temperatures below 28°F
kill the plant, so Zone 9b plantings need frost cloth or containers moved indoors during freezes;
ASPCA has no entry for *Ananas comosus*, so the pet flag is derived conservatively from UF/IFAS
FP039 irritant compounds and sharp saw-toothed leaf margins.
