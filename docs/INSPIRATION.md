# What other garden tools do, and what Plant Dashboard should take

*Draft, updated 2026-10-01. Modelled on the equivalent document in the DOOM project: survey
the field, then say for each idea whether it is **Taken**, **Deferred** or **Not
taken**, and why. Claims about other products come from their own pages or from
third-party reviews; where a review is written by a competitor it says so. Anything
marked "verify" must be checked before it drives a decision.*

Plant Dashboard sits between four families of product that each solve half of the
problem the owner actually has: growing annual beds, market-garden succession, and a
perennial food forest, on one property, over many years.

---

## 1. The field

### Annual-bed planners: GrowVeg, Almanac Garden Planner, Planter, Seed to Spoon, Seedtime

Drag-and-drop bed layout, companion-planting hints, frost-date calendars, crop
rotation. Pricing is typically about $25 to $50 a year; Seed to Spoon is free.

The recurring weakness, according to [Leaftide's comparison](https://leaftide.com/learn/best-garden-planning-apps/)
(Leaftide is itself a competitor, so treat this as a claim): GrowVeg, Almanac and
Planter do not track permanent plants such as fruit trees and perennials.

**Taken.** Seedtime's core idea: drop a crop on the calendar and it works out sow,
transplant and harvest dates for your location, then turns them into a task list.
Frost dates drive everything. Planned for P6.

**Not taken.** Rectangle-only layouts. A food forest is not a grid.

### Market-garden crop planners: Tend, Market Garden Planner, VeggieCropper, AgSquared, Qrop

Built for growers who sell: plan beds, crops and successions, then turn the plan
into tasks, timelines and harvest records. [Qrop](https://github.com/andreh11/qrop)
is free and open source and lets you batch-edit, duplicate and filter successions.

**Taken.** The pipeline *plan, then tasks, then harvest record*, and batch-editing of
successions, which is the difference between a toy and something usable at 60 beds.
Planned for P6.

**Deferred.** Finance, sales forecasting and CSA features (Tend advertises these).
They are a different product. Export to a spreadsheet instead.

### Garden journals: Gardenize

Photo-first: a diary per plant, notes and tags. Not a planner.

**Taken.** A photograph is the record. This is the same lesson DOOM took from Sortly:
shoot first, label later or never. Planned for P3.

### Permaculture and food-forest design tools: LiveStacks, Canopy, SAGE, TerraForge, Agroforestry Design Tool, AgroForest Designer, Food Forest Layer Visualizer

- [LiveStacks](https://www.livestacks.co/): map-based property design; "Stacks"
  (guilds) that visualise layers, check hardiness-zone compatibility, aggregate care
  needs and document edible and medicinal uses; map layers for permaculture zones,
  sectors, structures, water and soil; shareable designs. It lists seven layers:
  canopy, understory, shrub, herb, ground cover, root, vine.
- Canopy follows the SADIMET process (survey, analysis, design, implement, maintain,
  evaluate, tweak) with climate, landform, water, soil, sectors and zones.
- The ECHO [Agroforestry Design Tool](https://www.echocommunity.org/en/resources/7311c530-10d0-4439-862a-9adc569b7514)
  shows how a planting is likely to develop over time, with 2D views at years 3 and
  10 and an animation over 15 years.

As far as their public pages show, these tools are *design-time*: they do not
advertise day-to-day logging, watering, feeding, harvest records or inventory.

**Taken.** This is the differentiator, planned for P5: a map-based site design;
layers; a guild builder that checks it covers the functions a guild needs; a
design-year view of canopy at maturity; and SADIMET's observe-first ordering.

**Deferred.** 3D visualisation. 2D canopy circles that grow with age come first.

### Farm record-keeping: farmOS

Free and open source (GPL), self-hostable, with a JSON:API. The model is
[assets](https://farmos.org/model/type/asset/) (land, plants, animals, equipment),
[logs](https://farmos.org/model/type/log/) (activity, harvest, observation and so on,
pointing at assets and locations) and [quantities](https://farmos.org/model/type/quantity/)
(a value with a measure and units, attached to a log). Inventory is computed from
adjustment logs rather than stored as a number
([inventory](https://farmos.org/model/logic/inventory/)).

**Taken.** The shape: things on one side, an append-only event log on the other,
quantities inside events. It matches what the P1 schema needs anyway, and it fixes
the sync problem (concurrent log entries merge; they do not overwrite each other).

**Not taken.** Generality. farmOS models any farm; Plant Dashboard is deliberately
opinionated about plants, climate and advice. farmOS is the closest open-source
sibling (as Homebox is to DOOM), so its import and export format is worth supporting
later.

### Mixed annual and perennial: Leaftide

Per its own page it supports permanent plants with multi-year history, a plot
designer and "climate-aware scheduling" using growing degree days. It was the only
tool in its review that did. It is a vendor, so the review is not neutral.

**Deferred.** Growing-degree-day scheduling needs temperature history and per-crop
degree-day data that the plant library does not have yet.

---

## 2. Plant data: what can and cannot be used

The built-in database has 21 entries. Growing it is a licensing problem before it is a
data problem. Findings from 2026-09-30; **verify each before importing anything**.

| Source | What it offers | Constraint found |
|---|---|---|
| [PFAF](https://pfaf.org/user/cmspage.aspx?pageid=136) (Plants For A Future) | About 7,400 to 8,000 useful temperate plants | The paid database licence is stated as not for use in any software, app or website. Site images are non-commercial and no-derivatives. **Link out only.** |
| [Permapeople](https://permapeople.org/) | Over 8,500 plants and varieties, with fields such as layer, edible parts, hardiness zone, family; an [API](https://permapeople.org/knowledgebase/api-docs) | Content is CC BY-SA 4.0. The API states that commercial projects do not get free access and must negotiate. **Ask them before building on it.** |
| OpenFarm | A crowdsourced growing-guide database | **CC0 verified:** its README says all data is public domain and the code is MIT. Servers shut down April 2025; the repository was archived on 22 April 2025. [One volunteer's rescue](https://github.com/thefullnacho/openfarm-crops-rescue) recovered 340 crops from the Wayback Machine, also CC0. See below. |
| USDA PLANTS, GBIF, Wikidata | Taxonomy, common names, native ranges, invasive status | Believed to be public-domain or CC0, **from memory, not verified here**. |
| The owner's own curated entries | The trusted core | Fully owned. This is the seed of the "verified" layer. |
| User-contributed entries | The community library | Licence set by the terms of service. Decide it before launch. |

### What the OpenFarm snapshot is worth

Measured on 2026-10-01 against the rescued `crops.json`.

- **Licence: the best of any source.** No attribution and no share-alike, so it is
  compatible with AGPL code, a paid tier and an open community library. Keep our own
  pinned copy, with each record's Wayback URL and capture date, because the rescue is
  one volunteer's scrape.
- **Size and coverage.** 340 crops. Description 330, scientific name 305, sun 284,
  sowing method 282, height 268, row spacing 245, spread 222, companions 134, growing
  degree days 35. Only 212 have a scientific name, height and spread together. 300 of
  the 340 were captured between 2021 and 2025.
- **Fit with our list.** 17 of our 21 entries match by name or scientific name. Apple,
  lemon and coffee match only at genus level; fig is missing.
- **What helps the permaculture-first plan.** Height and spread, the inputs for canopy
  circles in P5c. Propagation method (bare-root tree, cuttings, crowns, rhizome,
  sucker) for planting events. Real woody and perennial entries (apple, apricot,
  almond, chestnut, black walnut, blueberry, blackberry, black currant, bay laurel,
  asparagus). Nitrogen-fixing cover crops (clover, alfalfa, lupin, vetch, fava bean).
- **What it lacks.** Layers, functions, lifespan, hardiness zones, edible parts,
  invasive status, watering, pH, nutrients, days to maturity. The permaculture
  workhorses I looked for are absent: comfrey, sea buckthorn, Siberian pea shrub and
  nasturtium. Woody entries often have no spread (black walnut, almond, bay laurel,
  banana, allspice), and some heights look like unit errors (bay laurel 70 m, banana
  40 m).
- **Quality.** The rescuer warns the data "degraded over the years" through casual
  wiki edits, cites a misidentification (ragweed filed as tansy), and says never to
  use it for edibility, foraging or plant-safety decisions. Companion data is
  crowd-sourced. Sowing method is free text with 184 distinct values.
- **Verdict.** Save it, as a scaffold. Import as unverified, with per-field provenance
  and range checks on the size values. Use it for names, sun, size and propagation;
  show companions only as unverified hints; never use it for safety claims. Its
  value is the licence and a proving ground for the import pipeline, not the content.
  Real permaculture data has to come from elsewhere.

The licence of the data is separate from the licence of the code. AGPL covers the
code; it says nothing about what can be redistributed in the library.

---

## 3. What permaculture asks of the product

These are not features to bolt on. Each one changes a noun in the data model, which
is why the model is designed for them in P1 even though the screens come later.

| Concept | What it requires | Where |
|---|---|---|
| **Perennials and trees** | Age, not "days grown"; lifecycle stages (establishment, bearing, mature, declining); yield that varies by year; pruning, grafting and coppice as events | P1, P7 |
| **Layers** (canopy to fungal) | A `layer` on every plant; a vertical-profile view | P4, P5 |
| **Functions** (nitrogen fixer, dynamic accumulator, pollinator or beneficial-insect habitat, pest confuser, mulch producer, windbreak, habitat) | A function vocabulary on plants, queryable | P4 |
| **Guilds** | A named group around an anchor plant, with a check that the needed functions are covered | P5 |
| **Zones 0 to 5 and sectors** (sun, wind, fire, water, wildlife) | Geometry on a site map; overlays | P5 |
| **Observe first** (SADIMET) | Site survey notes and fixed photo points *before* design; observations as first-class events | P5 |
| **Time** | Canopy that grows with age; a design-year slider; nurse species that are cut back as the canopy closes | P5 |
| **Water** | Swales, ponds, rain capture, irrigation zones as geometry; establishment watering that ends | P5, P7 |
| **Soil building** | Mulch, compost, cover crops, chop-and-drop and biochar as event types; organic-matter trend. The current schema is built around ppm and NPK. | P1, P7 |
| **Propagation and genetics** | Lineage, seed lots, grafts, cuttings, selection records | P4, H5 |
| **Native and invasive status** | A region-aware warning when a plant is invasive or regulated where the user lives. A trust feature for a tool that recommends plants. | P4 |
| **Microclimate** | A per-area offset to the effective hardiness zone (south wall, frost pocket) | P1 |

---

## 4. Design principles

Borrowed from DOOM's design principles. They are rules about what the software may
require, not preferences. **Confirmed: undo (principle 8). The rest are proposed.**

1. **Capture before categorisation.** Logging a watering or a harvest must not need a
   decision first. A photo or a number is enough; the rest is optional enrichment.
2. **A photograph is the record.** Especially for perennials, which are tracked for
   years.
3. **Perennials are first-class.** A tree is not an annual with a longer timer.
4. **Observe, then prescribe.** Permaculture's own first step. The app asks for
   observations before it suggests actions.
5. **Advice explains itself.** Every recommendation names the rule and the data
   behind it. No unexplained scores.
6. **Search beats browse.** Search in the header on every screen.
7. **Portability.** Import and export in both directions (JSON, CSV, GeoJSON).
   Nobody should trust a system they cannot leave, and for a self-hosted tool that
   is close to an obligation.
8. **Undo, not confirm.** *(Confirmed 2026-10-01.)* Soft delete and an undo path
   instead of scary dialogs. Soft-deleted data still needs a purge window, and
   account deletion must really delete.
9. **Plain copy.** No streaks, badges or congratulation.

---

## 5. What Plant Dashboard will not do

Stating these keeps the product coherent. The first two are the owner's decisions;
the rest are proposals to confirm.

- **No in-house pest or plant identification.** Link out to community forums and
  image search. No machine learning on our side.
- **No chemical-pesticide advice.** Treatments stay within diatomaceous earth, neem
  oil, beneficial and predator insects and similar basics, each with a bee-safety
  and read-the-label caveat.
- **No conversational assistant** for now (not selected).
- **No required fields before logging.**
- **No ads and no sale of user data.**
- **No hard dependency on another inventory system.** The Shed is Plant Dashboard's
  own inventory and works on its own. DOOM and others plug in as optional providers.
  *(Decided 2026-10-01; this reverses the earlier proposal to leave inventory to
  DOOM.)*
- **No scheduled feeding for established perennials by default.** Feeding is driven
  by observation or a soil test, not a calendar.
- **No import of data we are not licensed to use** (see section 2).

---

## 6. Deferred, with reasons

| Idea | Why it waits |
|---|---|
| Growing-degree-day scheduling | Needs temperature history and per-crop data; the OpenFarm snapshot has it for only 35 crops |
| 3D design view | Large effort; the 2D design-year view proves the idea first |
| Satellite and drone imagery | Imagery licensing and cost |
| Sales, CSA and payments | A different product; export instead |
| Native mobile apps | PWA first; revisit on real demand |
| Soil-moisture and weather-station sensors | An integration (for example Home Assistant), not core |
| QR and NFC tags on trees and beds | Natural fit with DOOM's label work; later, and the URL must come from configuration, not the request |
| Animals (chickens, bees, livestock) | Part of many permaculture systems; large enough to be its own phase |
