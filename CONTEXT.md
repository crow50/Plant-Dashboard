# Plant Dashboard

A phone-first tool for keeping track of everything you grow and care for, from an office potted plant to a permaculture food forest homestead.

## Language

**Garden**:
Everything you take care of, at any scale: one office pot or an entire farm.
_Avoid_: Using "Garden" for the plant catalog or for a single place within it

**Plant**:
Anything living in your Garden that you take care of: one tree, or a patch of the same thing (a bed of lettuce). Always something you have, never a catalog item.
_Avoid_: Planting, specimen

**Plant Guide**:
Reference for a kind of plant: its needs, how and when to harvest it, and what to do after. The built-in ones are pre-populated and read-only, and each section of one (core facts, feeding, companions) shows whether a person has reviewed it. You add a Plant to your Garden from a Plant Guide. The **Guides screen** (reached from the Garden tab) lists every built-in guide and opens each on its own, with its sources and what is signed off.
_Avoid_: Plant database, catalog entry, species

**Custom Plant Guide**:
A Plant Guide you create yourself for something the built-in ones don't cover (a neighbour's gooseberry). Private to you and fully editable. It can start as an editable copy of a built-in guide; the copy does not follow later changes to the original. One still used by any Plant, even a Removed one, cannot be deleted, only archived (hidden when adding a Plant).
_Avoid_: Custom plant

**Layer**:
A Plant's vertical position in a food forest: canopy, understory, shrub, herbaceous, ground cover, root, or vine; or **fungus**, for a mushroom, which is not a plant but is kept as one. Set on the Plant Guide and overridable on the Plant. A fungus guide is started by inoculating (see **Planting window**), and the build refuses a fungus without an inoculate window or an inoculate window on anything else.
_Avoid_: Zone, category

**Planting window**:
When and how a Plant Guide says to start the plant in a range of Hardiness Zones: a range of months and a method (seed, transplant, cutting, division, offset, or **inoculate**, which is for fungi). An inoculate window names what the spawn goes into, the **substrate**: logs, straw, wood chips or sawdust blocks. Shown on the Plant page as "How to start it".

**Seasonal window**:
The months a kind of Task is held to, such as harvesting from October to March. A Task can have **more than one**: lion's mane fruits in spring and again in fall, so its harvest Task has two. A due date inside any window stays; one between or after them waits for the nearest start.

**Uses**:
The tags saying what a Plant is good for: fruit, vegetable, nut, tea, herb, medicinal, nitrogen-fixer, pollinator and so on. A plant can have several. Chosen from one fixed list the app owns, the same for built-in and Custom Plant Guides. Replaces the old single "category".
_Avoid_: Category, type

**Lifecycle**:
How a Plant Guide says its plant is grown: as an annual, biennial or perennial, the way you treat it rather than its botany (a tomato is an annual here). Decides whether finishing its season means Removal or just a rest.

**Stage**:
Where a Plant is in its growth: seedling, vegetative, flowering, fruiting or dormant. It is never an ending; leaving the Garden is Removal.
_Avoid_: Status, harvested

**Feeder Class**:
How hungry a kind of plant is: light, moderate or heavy. Set on the Plant Guide and sets default feeding. A moderate or heavy feeder that is producing is suggested more; a light feeder never is.

**Feeding Plan**:
What to feed a Plant at each Stage, since needs differ between vegetative growth, flowering and fruiting. Comes from the Plant Guide and may be matched to Supplies in the Shed. Always a suggestion, never applied without you. A built-in guide shows amounts only once its feeding section has been reviewed; your own Custom Plant Guide's amounts are shown as yours.

**Feeding suggestion**:
What the app proposes for a due feed Task: the kind of feed the Plant's current Stage calls for, a Supply in the Shed that fits it, and an amount. Worked out fresh each time and never stored; you can change or ignore any part, and nothing is applied without you. Only feed Tasks get one: Soil Tests and amend Tasks do not.
_Avoid_: Recommendation, auto-feed

**Producing**:
A Plant harvested often lately (three or more Harvests in the last 30 days). A producing Plant that is a moderate or heavy feeder is suggested the top of its Stage's feeding amount range.
_Avoid_: Heavy producer, high yield

**Area**:
A named place in your Garden where Plants live. A Garden is one site with many Areas: "Raised bed 3", "Guild under the pear", "Greenhouse", "Kitchen windowsill". Inherits the Garden's Hardiness Zone and base soil and can override them.
An Area is a place, never a pot: a pot is how a Plant is grown (see **Container**).
_Avoid_: Location, location type, plot, bed or guild (each is one kind of Area), container Area

**Container**:
How a Plant is grown when it is not in the ground: a size (a whole number and a unit: gallons, liters, quarts, pints, or inches or centimeters across) and a material chosen from a list (fabric, plastic, clay, ceramic, wood, metal, concrete, other), shown as "1 gallon fabric", and optionally whether rain reaches it and its potting mix's pH and texture. It belongs to the Plant, so a pot moves between Areas with it. Whatever a Container sets is used before the Area's own rain and soil; what it leaves out comes from the Area. What an earlier version let the owner type that does not fit those ("1.5 gallon", "bamboo") is kept as written in a note. Size and material are choices so that they can later be handled differently for water retention. A Plant with no Container is in the ground. Before schema version 2 a container was a kind of Area; the migration gave each Plant in one the Area's size and material and made the Area a plain place of kind Other.
_Avoid_: Pot Area, container Area

**Soil Test**:
A dated reading of an Area's soil (pH, nutrients, texture). Taken often enough to set a baseline and show what amendments the Area needs; the Area shows its latest one. Plants inherit soil from their Area.
_Avoid_: Soil fields on a Plant, soil profile

**Guild**:
A kind of Area: a place where Plants that support each other are grown together. Plant Guides list good companions and bad neighbours, and the app suggests companions that belong in a Guild; it is a suggestion, never a requirement. A Plant is in one Area, so it is in at most one Guild.
_Avoid_: Guild as a label separate from an Area, a Guild spanning several Areas

**Hardiness Zone**:
The USDA zone for a place, based on average coldest winter temperature.
_Avoid_: Zone on its own (ambiguous)

**Permaculture Zone**:
A number from 0 to 5 saying how close an Area is to the house and how often you tend it (Zone 1 is the daily kitchen herbs; Zone 4 is the semi-wild woodlot). Optional on an Area.
_Avoid_: Zone on its own, Hardiness Zone

**Garden Center**:
A storefront for buying plants and supplies, powered by affiliate or shop links. Low priority.
_Avoid_: Greenhouse (the old name for this page), plant database

**Shed**:
Your inventory of Supplies (fertilizer, soil, amendments, tools). Applying a Supply to a Plant draws it down from here.
_Avoid_: Inventory, stock

**Supply**:
One item in the Shed, with a quantity and a unit.
_Avoid_: Product, item

**Shortfall**:
The part of a Log Entry's amount that the Shed did not have. A Supply never shows less than zero, so when you use more than is left the Supply shows "restock" and the Log Entry records the shortfall. You can dismiss the note; the record stays.
_Avoid_: Negative stock, overdraw

## Care

**Task**:
An upcoming piece of care for a single Plant: water, feed, amend, harvest, inspect. Recurring by default (interval from the Plant Guide, overridable per Plant) or one-off. A Plant has at most one open Task of each kind. You can create Tasks for every Plant in an Area at once; each Plant then keeps its own Task. A Task ends as done, Skipped, or cancelled (closed by the app because it no longer applies, such as after Removal). A Plant Guide can pause a kind in a Stage (no feeding while dormant); a Stage it does not mention keeps the kind's interval, so leaving one out never drops a Task. Water is never paused: a Plant always needs some water, so dormancy lengthens the interval and no seasonal window holds a water Task back.
_Avoid_: Reminder, event, due date

**Schedule**:
A Plant's open Tasks: one per kind, with no projected future ones. Today shows only those that are due or overdue.
_Avoid_: Frequency (a schedule is not a number of days)

**Overdue**:
A Task past its due date. It stays a single Task that shows how many days late; the app never adds catch-up Tasks or skips it for you.

**Skip**:
Deciding a Task is not needed this time. It closes with no Log Entry, since care did not happen, and the next Task comes one interval after today.
_Avoid_: Snooze, dismiss

**Snooze**:
Hiding a Task from Today until a later day. It is the same Task, still counted overdue from its original due date, and the next Task is unaffected.
_Avoid_: Skip, postpone

**Sheltered**:
An Area that rain does not reach, such as a greenhouse, an indoor shelf or a windowsill, heated or not. "Count rain as watering" never applies to Plants in a Sheltered Area.
_Avoid_: Indoor, covered

**Heated**:
An Area kept warm in winter: an indoor shelf, a windowsill or a greenhouse with a heater. An unheated greenhouse is Sheltered but not Heated. Separate from Sheltered because a roof keeps rain off without keeping the cold out. It describes the Area, not a guarantee that frost never reaches it.
_Avoid_: Frost-free, protected

**Log Entry**:
A record that care actually happened, on a real calendar date (today unless you backdate it). Completing a Task creates a Log Entry, and the next Task is created from the date it actually happened. Care logged without a Task still counts: it closes that Plant's open Task of the same kind. Rain counts as a watering, and entries made that way are marked as rain. Care for a whole Area is logged as one Log Entry per Plant.
_Avoid_: History item, record

**Harvest**:
Taking food or material from a Plant without ending it (picking leaves, fruit, nuts, cuttings). Repeatable, and records which part was taken and, optionally, an amount.
_Avoid_: Harvested as a Plant status

**Removal**:
A Plant leaving the Garden on a date with a reason (harvested whole, died, moved, given away). It stops appearing in the Schedule and Dashboard but its history stays.
_Avoid_: Delete (that destroys history), harvested, done

**Delete**:
Permanently erasing a Plant added by mistake, along with its history. Not the same as Removal.
