# Data model and storage shape

Type: grilling
Status: open
Blocked by: none

## Question

What is the stored shape of the model in IndexedDB: which entities are stored records (Garden, Area, Plant, Plant Guide, Task, Log Entry, Supply, Guild)? Are Tasks stored or derived from recurrence plus Log Entries? Identifiers, updatedAt and tombstones per ADR 0001. Do we migrate the existing localStorage data or start fresh? See docs/handoff.md for where the current code disagrees with the model.
