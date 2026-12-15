# Plant data sources: terms and fields

Ticket: [03-plant-data-sources.md](../issues/03-plant-data-sources.md)
Researched: 2026-12-02

## Question

For the Plant Guide fields in `CONTEXT.md` (Layer, Uses, Lifecycle, Feeder Class, per-Stage Feeding Plan, harvest guidance, companions, bad neighbours, zone ranges), which of USDA PLANTS, UF/IFAS Extension and Wikipedia/Wikidata can supply each field, under what reuse terms, and which fields no source covers?

## Read this first: how far the evidence goes

**I could not open any primary page.** In this session the network proxy returned 403 (`no rule or network setting allows this host`) or `ENOTFOUND` for `plants.usda.gov`, `www.nrcs.usda.gov`, `edis.ifas.ufl.edu`, `www.wikidata.org` and `en.wikipedia.org`. Every claim below comes from a web-search result that summarised a primary page and named its URL. I did not read the pages themselves, so wording is paraphrase, not quotation.

Confidence labels used in this file:

- **[S]** = stated in a search summary of the primary URL cited. Not read directly. Re-check before relying on it.
- **[M]** = from my own background knowledge, not verified in this session.
- **[UNVERIFIED]** = could not confirm at all.

Before any of this feeds the Plant Guide schema (ticket 10), allow those five hosts and re-read the URLs listed under "Re-verification checklist" at the end.

## Re-verified on primary pages, 2026-12-14

The hosts are reachable now, and the terms behind the built-in guides were read on the pages themselves. This supersedes the [S] labels for these points only.

- **UF/IFAS** (https://ask.ifas.ufl.edu/copyright): text is CC BY-NC-ND 4.0, "for any noncommercial purpose with attribution"; images are excluded from that licence. The treatment in ADR 0002 stands.
- **USDA PLANTS** (https://plants.sc.egov.usda.gov/DocumentLibrary/Pdf/PLANTS_Help_Document.pdf, "Plant Data Use"): plant information, lists and text are not copyrighted and free for any use, with a requested citation.
- **Wikidata** (https://www.wikidata.org/wiki/Wikidata:Licensing): structured data is CC0.
- **Wikipedia** (page footer): text is CC BY-SA 4.0.

## Reuse terms at a glance

| Source | What | Terms | Share-alike / attribution | Confidence |
|---|---|---|---|---|
| USDA PLANTS | Text, lists, maps, data | "Not copyrighted and free for any use"; cite as "USDA, NRCS. [year]. The PLANTS Database (http://plants.usda.gov, [access date])". Data.gov lists licence as CC0 | Citation requested, no share-alike | [S] |
| USDA PLANTS | Images | Public-domain images: unrestricted but full credit required (photographer/illustrator, institution, PLANTS Database). Copyrighted images only with the holder's permission. Linking to an individual image may need permission | Credit required per image | [S] |
| UF/IFAS EDIS and Ask IFAS | Publications | Conflicting statements, see below. Most restrictive current one: CC BY-NC-ND 4.0 | Attribution; non-commercial; **no derivatives** | [S], conflicting |
| UF/IFAS Gardening Solutions | Website pages | Footer says "© University of Florida IFAS Extension"; links to IFAS Web Policy. No Creative Commons licence found | Unknown | [S] (absence of a licence found; not proof) |
| Wikidata | Structured data (main, property, lexeme namespaces) | CC0 | None | [S] |
| Wikipedia | Article text | CC BY-SA 4.0 for new edits; older edits remain under CC BY-SA 3.0 | Attribution + share-alike on adaptations | [S] |
| Wikimedia Commons / Wikipedia images | Images | Each file carries its own licence on its file page | Varies per file | [S] |

### USDA PLANTS

- The current help document says plant information, "including the distribution maps, lists, and text", is not copyrighted and is free for any use, with a requested citation. [S] https://plants.usda.gov/assets/docs/PLANTS_Help_Document.pdf and https://plants.usda.gov/assets/docs/CitationsandAcknowledgements.pdf
- Image and data conditions are in https://plants.usda.gov/assets/docs/ConditionsofImageandDataUse.pdf [S]. Disclaimers: https://plants.usda.gov/assets/docs/Disclaimers.pdf (not summarised; [UNVERIFIED] content).
- Data.gov lists the dataset licence as Creative Commons CCZero: https://catalog.data.gov/dataset/plants [S]
- Archived (2008 to 2013) versions of the conditions page had stricter language on commercial image use. The search summary calls these outdated; the current documents govern. [S] e.g. https://webarchive.library.unt.edu/web/20120921152918/http:/plants.usda.gov/java/citePlants
- Provenance caveat [S]: some PLANTS core data (duration, the checklist) originates with John Kartesz and the Biota of North America Program. I did not verify whether that adds any third-party restriction, though the USDA statement says all plant information is free for any use. Treat as low risk, but cite PLANTS and note the origin.
- Values in the Characteristics set are approximations, mostly from field observation and literature, and many are relative to other species. This matters for the "never present as authoritative" rule in `map.md`. [S] https://plants.usda.gov/assets/docs/Charinfo.pdf

### UF/IFAS Extension

Three statements found, which do not agree. [S] for each:

1. Ask IFAS copyright page: documents are available under **CC BY-NC-ND 4.0** (attribution, non-commercial, no derivatives). https://ask.ifas.ufl.edu/copyright and https://edis.ifas.ufl.edu/es/copyright
2. Older EDIS wording: permission granted to use materials "in part or in full for educational purposes", provided full credit is given to UF/IFAS. Archived at https://webarchive.library.unt.edu/eot2008/20090116032828/http:/edis.ifas.ufl.edu/copyright.html
3. IFAS Extension web policy: credit in the form "Copyright University of Florida/Institute of Food and Agricultural Sciences, with date of publication"; materials may not be used commercially without permission; the "Solutions for Your Life" logo is trademarked. https://sfyl.ifas.ufl.edu/who-we-are/extension-web-policies/

EDIS articles are University Supported Works under UF Policy 1.018(3), so the university holds the copyright. [S] https://journals.flvc.org/edis/about

The search summary advises checking the copyright notice at the bottom of each specific publication. I could not do that.

Gardening Solutions (https://gardeningsolutions.ifas.ufl.edu) shows a university copyright footer and no Creative Commons licence in the results. [S] Assume "all rights reserved" until confirmed.

**Consequence for this app (my inference, not legal advice):** CC BY-NC-ND forbids adapted material and commercial use. Copying IFAS prose into built-in Plant Guides, or rewording it, is risky. Plain facts (a spacing, a number of days to harvest) are generally not copyrightable in the US, but that is a legal question to settle, and Gardening Solutions pages may be under different terms. Safest options, in order: link out to the IFAS page from the Plant Guide; use IFAS as a reference while a human writes guidance in their own words; ask IFAS for written permission. Also, UF/IFAS content is Florida-specific (zones roughly 8 to 11), which fits a Florida homestead but not other regions. [M] Whether the owner's homestead is in Florida is in ticket 07 and not known to me.

### Wikipedia and Wikidata

- Wikidata: structured data in the main, property and lexeme namespaces is CC0; text in other namespaces is CC BY-SA 4.0. [S] https://www.wikidata.org/wiki/Wikidata:Licensing
- Wikidata caveat [S]: community discussion questions whether data copied into Wikidata from copyrighted sources is clean. https://meta.wikimedia.org/wiki/User:Amgine/On_CC0 is one person's opinion, not policy. Practical risk for us is low for plain taxon facts; I have not assessed it further.
- Wikipedia: new edits are CC BY-SA 4.0, older edits stay CC BY-SA 3.0. [S] https://creativecommons.org/2023/06/29/wikipedia-moves-to-cc-4-0-licenses/ . Reuse needs credit, a licence link and a note of changes; share-alike applies to adaptations. https://creativecommons.org/licenses/by-sa/4.0/legalcode and https://www.mediawiki.org/wiki/Wikimedia_APIs/Content_reuse . I did not read the Wikimedia Terms of Use attribution section ([UNVERIFIED] exact attribution format, for example whether a hyperlink to the article satisfies it).
- Consequence: Wikidata is safe to embed. Wikipedia prose is usable only if each guide that adapts it is itself published CC BY-SA with attribution, which conflicts with a read-only built-in guide set unless we accept share-alike on those guides. Facts extracted from Wikipedia and rewritten are lower risk but need the same legal check as IFAS.

## Field by field

Columns: which source can supply the field, how (as structured data, or only as prose), reuse terms, and coverage. "Coverage" is about how much of a realistic homestead plant list (annual vegetables, herbs, fruit and nut trees, food forest plants) the source can fill.

| Field (CONTEXT.md) | USDA PLANTS | UF/IFAS | Wikipedia / Wikidata | Overall |
|---|---|---|---|---|
| **Scientific name, common name, family** (identity, not in the ticket list but needed as the key) | Yes, structured. Complete PLANTS Checklist with Symbol, Scientific Name with Authors, National Common Name, Family, downloadable as text [S]. Public domain | Prose only, per publication | Wikidata: taxon items with USDA PLANTS ID property (P700 per a mirror, [S] unconfirmed on wikidata.org). CC0 | Covered. Good join key: Wikidata links to PLANTS IDs |
| **Lifecycle** (annual, biennial, perennial) | Yes. "Duration" in PLANTS core data, so defined for all species [S]. Can be multi-valued (a plant can be annual and perennial in different regions) [M]. Public domain | Mentioned in prose, per publication | Wikidata has an item for annual plant (Q192691) [S], but I could not confirm a taxon-level property that records it ([UNVERIFIED]). Wikipedia: taxobox/prose only | **Covered well by USDA.** Beware cultivated crops treated as annuals that are botanically perennial (tomato, chilli): PLANTS reports botanical duration, while the app's Lifecycle drives Removal vs rest, so a human decision is needed for those [M] |
| **Layer** (canopy, understory, shrub, herbaceous, ground cover, root, vine) | Partial. "Growth Habit" in core data (tree, shrub, subshrub, forb/herb, graminoid, vine) [S for existence; M for value list]. Maps to canopy/shrub/herbaceous/vine. Mature height (feet) exists in Characteristics for the conservation subset only [S] | Not as a field | Wikidata: growth form concept exists in Wolfram's data but I found no confirmed Wikidata property ([UNVERIFIED]). Wikipedia prose may say "small tree" | **Partial.** Understory, ground cover and root are food-forest concepts, not botanical ones: no source supplies them. Needs author judgement, informed by height and habit |
| **Uses** (fruit, vegetable, nut, tea, herb, medicinal, nitrogen-fixer, pollinator) | Partial. Characteristics include items like human palatability and nitrogen fixation [M, not confirmed this session], but Characteristics data covers only about 2,500 conservation-important plants [S], mostly natives, not garden crops | Prose per crop (Florida Vegetable Gardening Guide, VH021, covers vegetables [S]) | Wikidata may have edible-part or use data for some taxa ([UNVERIFIED]). Wikipedia: prose on culinary and medicinal use | **Weak as structured data.** Best realistic route is human-assigned tags, with Wikipedia/IFAS as reading material. Nitrogen-fixer is derivable from family (Fabaceae, via the family field) with exceptions [M]. "Pollinator" is not a plant property in any source I found |
| **Feeder Class** (light, moderate, heavy) | Closest is "Fertility Requirement" in Characteristics [S, field exists], again conservation subset only and aimed at wild-plant soil fertility, not crop nutrient demand. Semantic mismatch | IFAS vegetable guide gives fertiliser types and rates; Gardening Solutions says rates and timing differ by plant [S]. Not stated as light/moderate/heavy; I did not see crop-by-crop classes ([UNVERIFIED]) | Wikipedia prose only, not systematic | **No source supplies it as a field.** Heavy/light feeder is common gardening folklore with variable lists. Needs an authored value; IFAS rates could justify it for vegetables if reuse terms allow |
| **Feeding Plan per Stage** (seedling, vegetative, flowering, fruiting, dormant) | None | Closest: sidedressing and timing advice in the vegetable guide (for example manure worked in 90 to 120 days before harvest, 25 to 100 lb per 100 sq ft [S]). Florida soils, per crop, not per Stage | None | **No source covers it.** Highest-risk data per `map.md`. Must be authored, labelled as a suggestion, and tied to a reviewed marker |
| **Harvest guidance** (how, when, what to do after) | None found | Yes, as prose, strongest source for vegetables and some fruit (VH021; a Leon County IFAS guide has a "Harvest Guide" section, contents not read [S]). Terms: CC BY-NC-ND at best | Wikipedia prose, uneven | **Covered as reading material only**, not structured, and the reuse terms prevent copying IFAS text. Needs authored text |
| **Companions** and **bad neighbours** | None | Leon County IFAS guide has a "Companion Plants, Biodiversity, and Bugs" section, contents not read [S] | No structured data found ([UNVERIFIED] on Wikidata); Wikipedia has a general article, not per-plant lists | **No authoritative source.** Extension sources say traditional companion charts have entertainment rather than scientific value (University of Arizona, WSU), with a few well-supported cases such as sunflower allelopathy and pest-predator attraction [S]: https://extension.arizona.edu/publication/companion-planting , https://pubs.extension.wsu.edu/?p=11537 . Present as suggestions with an "evidence: folk / limited" flag |
| **Zone ranges** (Hardiness Zone) | I found no per-plant hardiness-zone field. Characteristics list minimum temperature and frost-free days [S, field names; coverage again the conservation subset] | Zone info in prose, per publication, Florida-focused | Wikidata: no confirmed property ([UNVERIFIED]). Wolfram has one but that is not Wikidata | **Weak.** Plant-to-zone ranges are mostly in commercial and university plant lists, not a free structured source I could confirm. The USDA zone map itself (USDA ARS) is a different dataset and out of scope here; ticket 14 covers zone lookup by location |

## Fields no source covers

No source I examined provides these as structured, reusable data, so they have to be authored by a person (or drafted and reviewed, per the "Plant Guide authoring workflow" item in `map.md`):

1. **Per-Stage Feeding Plan.** Nothing maps nutrients to seedling, vegetative, flowering, fruiting or dormant.
2. **Feeder Class** as light/moderate/heavy. Only a loose, wild-plant "Fertility Requirement" in USDA PLANTS and prose rates in IFAS.
3. **Companions and bad neighbours.** Prose and folklore only; the evidence base itself is weak.
4. **Layer values specific to food forests** (understory, ground cover, root). USDA Growth Habit gives a rough starting point only.
5. **Uses tags such as pollinator, tea and nitrogen-fixer** as consistent plant properties across the whole list. Partially derivable from family or prose; no source gives the complete tag set.
6. **Plant-to-Hardiness-Zone ranges** as a free, structured, per-plant field (low confidence: I may have missed a source; see "Not looked at").
7. **Harvest guidance as structured data** (how, when, what after). It exists as IFAS and Wikipedia prose, which cannot simply be copied (see reuse terms).

## Fields a source does cover reasonably

- **Identity and name matching:** USDA PLANTS checklist (public domain) and Wikidata (CC0), cross-linked through the USDA PLANTS ID property.
- **Lifecycle** (annual, biennial, perennial): USDA PLANTS Duration, with human override for cultivated crops.
- **Layer, rough:** USDA Growth Habit.

## Recommendations for ticket 10 (schema), pending re-verification

- Store a `source` and `licence` per field value, and an authored/reviewed marker, so that feeding and companion data are never shown as authoritative.
- Use USDA PLANTS and Wikidata for identity, lifecycle and growth habit (permissive, no share-alike).
- Treat IFAS and Wikipedia prose as reading material and outbound links, not as copy-in text, until licence questions are settled. If IFAS content is wanted in-app, write to IFAS for permission, because the ND clause (if confirmed) rules out adaptation.
- Author feeding, feeder class, companions, layer (food-forest values) and Uses by hand, with these shown as suggestions.

## Not looked at, or could not verify

- The live PLANTS Characteristics field list and value vocabularies; the help document and Charinfo PDF could not be read. Specifically unverified: exact Growth Habit values, existence of "Palatable Human" and "Nitrogen Fixation" fields, whether any hardiness-zone field exists.
- Whether PLANTS offers a stable public API or bulk download of Characteristics, and its rate limits. A third party (Zenodo, GBIF) hosts copies, for example https://gbif.org/dataset/705922f7-5ba5-49ab-a75d-722e3090e690 and https://zenodo.org/records/20646743 ; I did not check their licences, which may differ from USDA's.
- Wikidata property IDs and taxon coverage for: life cycle, growth habit, hardiness zone, edible part, use. Only the existence of the "annual plant" item was confirmed; the P700 USDA PLANTS ID mapping is from a mirror (https://kg.jstor.org/wiki/Property:P700), not wikidata.org.
- The live per-publication copyright notice on any EDIS page; which of the three IFAS statements is current; Gardening Solutions' own terms (https://gardeningsolutions.ifas.ufl.edu, IFAS Web Policy page).
- Exact Wikimedia Terms of Use attribution requirements.
- Other free sources outside the ticket's three (for example the USDA ARS Plant Hardiness Zone Map, Open Food Facts-style crop datasets, other state extension services with open licences). Not researched because the ticket named three sources.
- Not legal advice; the "facts are not copyrightable" reasoning above is a general US principle from my background knowledge [M], not checked against any source here.

## Re-verification checklist (hosts need to be allowed first)

1. https://plants.usda.gov/assets/docs/ConditionsofImageandDataUse.pdf and https://plants.usda.gov/assets/docs/PLANTS_Help_Document.pdf (terms, field list, download options)
2. https://plants.usda.gov/assets/docs/Charinfo.pdf (Characteristics fields and value lists)
3. https://ask.ifas.ufl.edu/copyright and a sample page, for example https://edis.ifas.ufl.edu/publication/VH021 (current licence on the page itself)
4. https://sfyl.ifas.ufl.edu/who-we-are/extension-web-policies/ and the Gardening Solutions footer links
5. https://www.wikidata.org/wiki/Wikidata:Licensing and the Wikidata property list for plant traits
6. https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use (attribution wording; not searched, URL from my background knowledge [M])

## Sources cited

- https://plants.usda.gov/assets/docs/ConditionsofImageandDataUse.pdf
- https://plants.usda.gov/assets/docs/CitationsandAcknowledgements.pdf
- https://plants.usda.gov/assets/docs/PLANTS_Help_Document.pdf
- https://plants.usda.gov/assets/docs/Charinfo.pdf
- https://plants.usda.gov/assets/docs/Disclaimers.pdf
- https://catalog.data.gov/dataset/plants
- https://webarchive.library.unt.edu/web/20120921152918/http:/plants.usda.gov/java/citePlants
- https://ask.ifas.ufl.edu/copyright
- https://edis.ifas.ufl.edu/es/copyright
- https://webarchive.library.unt.edu/eot2008/20090116032828/http:/edis.ifas.ufl.edu/copyright.html
- https://sfyl.ifas.ufl.edu/who-we-are/extension-web-policies/
- https://journals.flvc.org/edis/about
- https://gardeningsolutions.ifas.ufl.edu
- https://gardeningsolutions.ifas.ufl.edu/care/fertilizer/applying-fertilizer-to-vegetables
- https://ask.ifas.ufl.edu/publication/VH021/about
- https://www.wikidata.org/wiki/Wikidata:Licensing
- https://www.wikidata.org/wiki/Q192691
- https://kg.jstor.org/wiki/Property:P700
- https://meta.wikimedia.org/wiki/User:Amgine/On_CC0
- https://creativecommons.org/2023/06/29/wikipedia-moves-to-cc-4-0-licenses/
- https://creativecommons.org/licenses/by-sa/4.0/legalcode
- https://www.mediawiki.org/wiki/Wikimedia_APIs/Content_reuse
- https://extension.arizona.edu/publication/companion-planting
- https://pubs.extension.wsu.edu/?p=11537
