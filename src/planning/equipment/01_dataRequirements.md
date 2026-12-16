# Data requirements

Settled in the planning conversation of 2026-12-16. Stored types are intentionally minimal: add properties as they come up.

> **Agents:** read this before implementing or changing any module listed here.

Reference: `src/app/studyDecks/` (file layout of a data module). A deviation can be valid; discuss it with the user first.

## Layout and nesting rule

```
src/app/
  equipment/
    equipmentClass/
    part/
    maintenanceRequest/
```

This is a proposal for step 2 and is not yet decided. Confirm it with the user before creating folders.

- **Dependency direction:** `equipmentClass` is imported by `part` and `equipment`. `part` and `equipment` are imported by `maintenanceRequest`. Nothing imports `maintenanceRequest` except the graph selector and screens.
- **Data modules** (they own a model): a child holds a key string of what it points at, never the parent's types.
- **The hydrated graph** is a derived module (no model): a leaf, imported by no data module.
- Pure logic (tree walking, `workIncludingChildren`, date filtering) lives in pure helpers. The `x` classes and selectors are thin wrappers over them (`AGENTS.md`).

## Conventions

- **Naming:** `Part`, not `EquipmentPart`. The stored record of work is `PartWork`.
- **Id and key:** a bare `id` or `key` property is never used. `thingId` is the default (`requestId`). `Key` is used only where a real-world id and a storage key must be told apart: `equipmentId` is the shop's number ("8"), `equipmentKey` is the stored identity. A serial number is never a key (serials can be missing or wrong).
- **Keys** are UUIDs minted client-side. Saves are upserts on the key; identical content is ignored.
- Dates are strings (`yyyy-MM-dd` for days, ISO for instants).
- Data modules export only their `Doc` type. Hydrated types are defined only when a screen needs them.
- Not loaded = empty array or base object, never `undefined` or `null` checks.
- A request holds `reportedBySaId`: authored history, kept when a user is deleted. State this in its Types file.

## Equipment vs Part

- **Equipment** is anything with a serial number (a VIN for vehicles; no code distinction). It is an instance with identity, such as Truck 8 or "the Toro". A carried thing (the Toro on Truck 8) is still its own Equipment.
- **Part** is a class-level component node that has no serial number, such as a hose reel or its swivel. Parts nest because unserialized things have repairable sub-components.
- **Why the split:** Kevin should not have to create a record for Truck 9's hose reel before recording its swivel. The serial line is what lets him skip instances. A merged `Part` + `PartClass` model was considered and declined on 2026-12-16 for that reason; revisit only if per-instance history of unserialized parts becomes a real need.
- To serialize a class later (for example push spreaders), create Equipment records of that class. No migration is needed.

## Modules

**equipmentClass**
- `EquipmentClassDoc`: `classKey`, `label`.
- Data, not a code union (never hard-code `"truck" | "hoseReel" | ...`).

**part** (under `equipmentClass`)
- `PartDoc`: `partKey`, `classKey`, `parentPartKey?`, `name`, `brands[] { brand, comments }`.
- The library starts empty. Kevin creates nodes on the fly, so the parent must exist before the child. The UI allows adding a part under a chosen parent in one action. `parentPartKey` is guarded against cycles.

**equipment**
- `EquipmentDoc`: `equipmentKey`, `classKey`, `equipmentId`, `modelNumber?`, `serialNumber?`, `parentEquipmentKey?`.
- Display label is `{class.label} {equipmentId}` ("Truck 8", "Toro 4").
- `parentEquipmentKey` is informational for carried equipment and may change.
- A `retired` flag is preferred over deleting.

**maintenanceRequest**
- `MaintenanceRequestDoc`: `requestId`, `techComment` (rich text with mention metadata, never rewritten by Kevin), `reportedBySaId`, `equipmentKeys[]`, `partKeys[]`, `shopComment?`, `closedOn?`, `partWork[]`.
- `equipmentKeys[]` and `partKeys[]` are the editable truth Kevin maps or remaps. They are many-to-many and need no join collection. A request with no mentions is valid.
- An Equipment + Part pair in one request carries the context ("Truck 8" + "HoseReel.Swivel"). No serial-level part mounting is stored.
- `PartWork` (embedded in the request): `partKey`, `equipmentKey`, `workType: "fixed" | "replaced"`, `vendor?`, `price?`, `performedOn`.
- Ops and capabilities per module: decide when building (use the `permission` skill).

## The work record (`PartWork`)

- **Stored once, on the request.** `Equipment.parts` and `equipmentsFixed` are derived and never stored, so the two copies cannot drift.
- **Leaf only.** A line stores the most specific part touched (the swivel), not the path. Hierarchy (hoseReel[swivel]) comes from `parentPartKey`, so reparenting or fixing the tree never rewrites history.
- **Whole-assembly work** is a line on the assembly (the reel). `workIncludingChildren()` on the reel rolls up the reel and every swivel job.
- **Equipment choice:** work on a hose reel is normally recorded against the nested spray-rig Equipment (Kevin can create it on the fly; `serialNumber` is optional). Recording against Truck 8 directly is allowed.
- **Class check:** a work line whose `part.classKey` differs from its `equipment.classKey` shows a warning in the work-entry UI. It is never a save error.

## Hydrated graph (goal shape)

Built like `makeCustomersSelector`: one selector wires everything with `Grouper` maps in two phases (builders, then back-references), then attaches `x` utility classes.

- **Equipment:** `class`, `parent`, `equipments[]`, `partTree[]` (library parts that have work on this equipment, plus their ancestors, nested), `requests[]`.
- **Part:** `class`, `parent`, `children[]`, `work[]` (across all equipment).
- **PartWork:** `part`, `equipment`, `request`.
- **MaintenanceRequest:** `equipments[]`, `parts[]`, `partWork[]`.
- **`x` methods** answer questions on demand (`part.x.workSince(date)`, `partNode.x.workIncludingChildren()`), instead of one selector per question. One tree utility is shared by Equipment and Part nodes.
- The graph rebuilds when any input changes. That is acceptable at hundreds of equipment and thousands of requests.
- Kevin's table (created order; first equipment, first part, `techComment`) is derived from this graph, not stored.

## Deletion

| Event | Result |
|---|---|
| Equipment deleted while a request or work line points at it | block (prefer `retired`) |
| Part deleted while a request or work line points at it | block (prefer `retired`) |
| Part deleted while it has children | block |
| Equipment deleted while it has child equipment | block |
| User deleted | requests are kept (`reportedBySaId` is authored history) |

Read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op. The existing registry (`src/app/studyDeletion/`) is study-specific, so a registry for this feature is needed. Verify the engine handles a record that is its own child (parts, equipment) before relying on it. A module is not finished until its delete rules are in the registry.

## Access

- Capability group and resource per module: not decided. Ask the user which group when building (use the `permission` skill).
- Not decided: which kinds of user need which bundle. Techs file requests; Kevin maps, closes and records work.

## Open for later

See `02_openQuestions.md`.
