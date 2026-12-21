# Data requirements

Stored types are intentionally minimal: add properties as they come up.

> **Agents:** read this before implementing or changing any module listed here.

Reference: `src/app/studyDecks/` (file layout of a data module). A deviation can be valid; discuss it with the user first.

## Layout and nesting rule

```
src/app/
  equipment/
    equipmentClass/
    part/
    equipment/
    maintenanceRequest/
    maintenanceIssue/
    graph/          (derived, no model)
    _lib/           (shared helpers, such as wouldCreateCycle)
```

- **Dependency direction:** `equipmentClass` is imported by `part` and `equipment`. `part` and `equipment` are imported by `maintenanceIssue`. `maintenanceRequest` imports no other data module. Nothing imports `maintenanceRequest` or `maintenanceIssue` except each other's key checks in routes, the graph selector and screens.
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

- **Equipment** is an instance the shop can tell apart: it has a shop number (`equipmentId`) or a serial number (a VIN for vehicles; no code distinction), such as Truck 8 or "the Toro". A carried thing (the Toro on Truck 8) is still its own Equipment.
- **Unnumbered equipment** (push spreaders with no number or serial) has no Equipment record. An issue about one names its class instead, and the class history (all work on parts of that class, all issues of that class) covers it.
- **Part** is a class-level component node, such as a hose reel or its swivel. A part has no identity of its own. Parts nest because things have repairable sub-components.
- **Why the split:** Kevin should not have to create a record for Truck 9's hose reel before recording its swivel. The line between a record and no record is what lets him skip instances. A merged `Part` + `PartClass` model was considered and declined for that reason; revisit only if per-instance history of unserialized parts becomes a real need.
- If the shop later starts numbering a class (for example push spreaders), create Equipment records of that class. Earlier issues keep their `classKey`, so no migration is needed.

## Modules

**equipmentClass**
- `EquipmentClassDoc`: `classKey`, `label`, `retired?`.
- Data, not a code union (never hard-code `"truck" | "hoseReel" | ...`).

**part** (under `equipmentClass`)
- `PartDoc`: `partKey`, `classKey`, `parentPartKey?`, `name`, `retired?`. (Brands were dropped 2026-12-19. Old stored `brands` values are ignored.)
- The library starts empty. Kevin creates nodes on the fly, so the parent must exist before the child. The UI allows adding a part under a chosen parent in one action. `parentPartKey` is guarded against cycles.

**equipment**
- `EquipmentDoc`: `equipmentKey`, `classKey`, `equipmentId` (a whole number from 1, so typed text can be read safely: a word of digits is a number, "8A" is not storable), `modelNumber?`, `serialNumber?`, `parentEquipmentKey?`, `retired?`.
- Display label is `{class.label} {equipmentId}` ("Truck 8", "Toro 4").
- Equipment, a new class and nested equipment can be made in one action from the create dialog (a class first, then each piece in the one above). How typed text is read into them is in `04_screens.md`.
- `parentEquipmentKey` is informational for carried equipment and may change.
- A `retired` flag is preferred over deleting. `retired?` exists on equipment, parts and classes: it hides the record from pickers and lists unless it is the current choice, and duplicate checks still count it. A save that omits it clears it.

**maintenanceRequest**
- `MaintenanceRequestDoc`: `requestId`, `techComment` (plain text), `reportedBySaId`, `status?` (`submitted | acknowledged | closed`, missing reads as submitted), `acknowledgedAt?`, `closedAt?` (ISO instants set by the server), `closedBySaId?` (who closed it). The note is filed once and never edited; a repeat save of the same key returns the stored request.
- Status is stored here, not derived: it is request metadata, and closing a note is Kevin's decision (he may have identified only some issues). Moves forward only (submitted, acknowledged, closed; a note may be closed straight from submitted) through `setStatus`. Closing records `closedBySaId` (on a kiosk session the closer's own login, checked for that one act and never stored; same helper as closing an issue). Acknowledging is not signed and records only `acknowledgedAt`.
- **"In process"** is inferred at read time (`RequestUtils.status`): acknowledged and at least one issue. Never saved. A submitted request with issues stays submitted until Kevin acknowledges it.

**maintenanceIssue**
- `MaintenanceIssueDoc`: `issueId`, `requestId`, `equipmentKey?`, `classKey?`, `issueComment`, `closedOn?`, `closedBySaId?` (set with `closedOn` by `setClosed`, removed on re-open), `partWork[]`. Flat document; the request does not hold its issues.
- Kevin reads a tech's note and splits it into issues. A note with two problems is two issues.
- **Every issue names exactly one of `equipmentKey` or `classKey`** (the save refuses neither and refuses both). Equipment is a record the shop can tell apart (a shop number or a serial). Equipment with neither, such as push spreaders, gets no record: the issue names its class and the class history still works. When equipment is named the class comes from the equipment, so `classKey` is never stored beside it and cannot drift. The issue's class (`issue.class` in the graph) is the equipment's class, else `classKey`. `Equipment` stays strict: `equipmentId` is required, `serialNumber` optional, no placeholder per-class records.
- An issue has no part of its own: a part is named only on a `PartWork` line. A line's part whose class differs from the issue's class is a UI warning only, never a save error. `issueComment` is Kevin's notes on the issue (it was `shopComment`).
- A line with no `workType` names the problem part with nothing done yet. It saves that way, counts toward the part's issues but not as work or cost, and keeps the issue from closing (`issueCloseProblem`, enforced by `setClosed`).
- `PartWork` (embedded in the issue): `partKey`, `equipmentKey?`, `workType?` (`fixed`, `serviced`, `replaced` or `vendorRepair`; the table `PART_WORK_TYPES` says which of vendor and price each takes), `vendor?`, `price?`, `performedOn`, `partWorkComment?` (Part Notes, left out when blank). No serial-level part mounting is stored.
- Own capability resource `maintenanceIssues` (read, write), separate from the request's, because the shop's rights differ from the techs'.
- Keys are client-minted UUID strings (`requestId`, `issueId`), so no "next id" lookup.

## The work record (`PartWork`)

- **Stored once, on the issue.** `Equipment.parts` and `equipmentsFixed` are derived and never stored, so the two copies cannot drift.
- **Leaf only.** A line stores the most specific part touched (the swivel), not the path. Hierarchy (hoseReel[swivel]) comes from `parentPartKey`, so reparenting or fixing the tree never rewrites history.
- **Whole-assembly work** is a line on the assembly (the reel). `workIncludingChildren()` on the reel rolls up the reel and every swivel job.
- **Equipment choice:** work on a hose reel is normally recorded against the nested spray-rig Equipment (Kevin can create it on the fly; `serialNumber` is optional). Recording against Truck 8 directly is allowed. A line may name no equipment (a push spreader impeller when spreaders have no records).
- **Class check:** a work line whose `part.classKey` differs from its `equipment.classKey` shows a warning in the work-entry UI. It is never a save error.

## Hydrated graph (goal shape)

Built like `makeCustomersSelector`: one selector wires everything with `Grouper` maps in three phases (builders, back-references, then `x` utility classes).

- **Equipment:** `class`, `parent`, `equipments[]`, `partTree[]` (library parts that have work on this equipment, plus their ancestors, nested), `issues[]`, `work[]`.
- **Part:** `class`, `parent`, `children[]`, `issues[]` (each issue with a line on this part, done or not, once), `work[]` (across all equipment; includes lines with no work type yet, which `isWorkDone` tells apart).
- **PartWork:** `part`, `equipment | null`, `issue`.
- **MaintenanceIssue:** `request`, `equipment | null`, `class | null` (equipment's class, else `classKey`; null only if that class is not loaded), `work[]`.
- **Class history** (for equipment without records): `workForClass` (work on parts of a class, across all equipment) and `issuesForClass` in `graph/_lib/workTree.ts`, and `workByClass` / `issuesByClass` maps in the selector. Classes stay plain `EquipmentClassDoc`.
- **MaintenanceRequest:** `issues[]`, `x.status` (`submitted | acknowledged | in process | closed`), `x.allIssuesClosed`.
- **`x` methods** answer questions on demand (`part.x.workSince(date)`, `part.x.workIncludingChildren()`), instead of one selector per question. One tree utility is shared by Equipment and Part nodes.
- The graph rebuilds when any input changes. That is acceptable at hundreds of equipment and thousands of requests.
- Kevin's inbox (requests by status) and issue table (equipment, the parts on its lines, `techComment` of the request) are derived from this graph, not stored.

## Deletion

Deleting is for errant entries, not the normal workflow (retire instead). The rule is **cascade for the tree, block for history**, set in `src/app/equipment/deletion/equipmentDeletionRegistry.ts`:

| Event | Result |
|---|---|
| Equipment deleted | nested equipment cascades; an issue or work line on it or on its nested equipment blocks (prefer `retired`) |
| Part deleted | child parts cascade; a work line on it or on a child part blocks, finished or not (prefer `retired`) |
| Class deleted | its parts cascade; equipment of the class, an issue naming the class, or anything blocking a part blocks |
| Request deleted | its issues cascade, with their embedded work lines (the explicit way to remove history) |
| Issue deleted | nothing cascades or blocks; its work lines are embedded in it |
| User deleted | requests are kept (`reportedBySaId`, `closedBySaId` are authored history) |

Each resource's `delete` capability gates its `assessRemove` and `remove` ops (superusers only until the bundles exist). The UI is one `DeleteEntityDialog` with a strong warning, the list of what goes with the record, a refusal while history blocks it, and a typed confirmation (the record's name, or DELETE for a request or issue). Read `src/lib/relationalDelete/relationalDelete.readme.md` before changing a `remove` op. A module is not finished until its delete rules are in the registry.

## Access

- **Capabilities:** one group, `equipment` (`src/permission/groups/equipment.ts`), with resources `equipmentClasses`, `parts`, `equipment`, `maintenanceRequests` and `maintenanceIssues`, each read/write/delete. A new resource is held by superusers only until a bundle holds it.
- **Who holds what:** Kevin reads and writes classes, parts, equipment and issues. A tech files a request, which is a plain note, so needs only `maintenanceRequests.write` and no read access to the tree. Acknowledging and closing a request (`setStatus`) needs `maintenanceIssues.write`, so a tech cannot move a note's status (verbs are fixed at read/write/delete, so no separate triage verb). The `maintenanceRequest` and `maintenanceExecution` bundles are hard-coded last, once every feature exists (open question 8).
- **Kiosk submission:** the shop PC is a shared kiosk user (`isKiosk`) holding `maintenanceRequests.write`. The session authorises; the author is whoever types their own credentials. The server decides from the user document (not a client flag): kiosk session means `credentials` are required on insert, verified without creating a session, the person must not be a kiosk or `mustChangePassword`, and must hold `maintenanceRequests.write`. Other sessions use the signed-in user. The stored field stays `reportedBySaId`. Credentials are never stored or logged. Closing an issue works the same way: on a kiosk session the closer's credentials are required, the closer must hold `maintenanceIssues.write`, and `closedBySaId` (authored history, kept when a user is deleted) names them.

## Open for later

See `02_openQuestions.md`.
