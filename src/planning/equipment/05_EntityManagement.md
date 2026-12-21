# Equipment maintenance: entity management

How Kevin looks after the trees of equipment, classes and parts: see them, check their history, fix them, retire them. This is step 5d of `00_overview.md` plus the right-hand panel of the inbox. Detail only the next slice; the rest are ideas.

> **Agents:** read this before changing `ManageEntitiesPanel` or its three tabs, the `inboxWorkspace` state, or anything that edits, retires or merges equipment, classes or parts. For the screen around it read `04_screens.md`; for the data rules read `01_dataRequirements.md`.

## What exists

Built, unit tested and tried by hand (2026-12-18). The inbox has three columns: requests, the selected note and its issues, and `ManageEntitiesPanel`, cut in half so each half scrolls on its own.

- **Top half:** the entity tabs (Equipment Classes, the default, then Equipment, Parts), `ListToolbar` (filter box and "Show retired" switch, filter kept per tab) and the list. Equipment and parts are collapsed **trees** (`TreeList`, rows from `_lib/treeLogic.ts`); parts sit under a header per class; classes are a flat list. Every row has a muted usage hint (`usageHint`, `_lib/inboxLogic.ts`: "3 issues, 1 work line", rolled up while a node is collapsed), which also exposes duplicates. A pick in an issue, or anything created or dragged, opens the tree down to its row and scrolls to it. Rows can be dragged to reparent (native HTML5): equipment onto equipment or the top-level strip, a part onto a part of its class, its class header or the strip. A refused target never accepts the drop. Keys: Up and Down move and select, Right opens, Left closes or goes to the parent.
- **Bottom half:** `ManageModePane` with a mode tab strip (Edit Details, Reports, Add New). **Edit Details** shows `EquipmentDetail` (number, model, serial, carried by, retired), `ClassDetail` (name, retired) or `PartDetail` (name, sits in, retired) for the selected row. Each has an explicit Save that sends the whole record, shows the reason when refused (`_lib/manageEditLogic.ts`: duplicate number or name, loops, wrong class), and is hidden without the write capability. Parent lists leave out the record and everything under it. **Add New** shows the create form for the tab's kind, inline (the same `CreateForm` as the dialog; a part picks its class first); what it makes becomes the selection and the pane returns to Edit Details.

State is `inbox/inboxWorkspaceSlice.ts` with selectors in `inboxWorkspaceSelect.ts`:
- `last{Equipment,Class,Part}Key`: the last thing Kevin chose for an issue. Set from `IssueForm` (`pickEquipmentForIssue`, `pickedClass`, `pickPartForIssue` in `inboxWorkspaceThunks.ts`). Equipment and parts carry their class, so a pick sets `lastClassKey` too. The thunks read the class from the store at dispatch time, so a record created a moment ago from the dialog still resolves.
- `selected*Key`: what the panel shows. A pick sets last and selected together and switches the tab. Selecting inside the panel moves only the selection, so the last pick is not lost.
- `manageTab`, `manageMode` (`details | reports | add`), and selectors that hydrate each key to its graph object (or null).
- Tree state: `expanded` (open node keys per tree tab; parts also hold the class header keys), `filter` (text per tab) and `showRetired`. `revealEquipment` and `revealPart` (thunks) open the ancestors of a key; the pick thunks, Add New and a drop call them.
- An empty string means nothing chosen. Reducers are tested in `src/__tests__/equipment/inbox/inboxWorkspaceSlice.test.ts`.

## Ideas

Ordered by suggestion. Items marked done are built.

1. **History for the selected item (done: the Reports mode, below).** Read-only; it joined the bottom pane as the `reports` `ManageMode` value. Equipment: what was done to it this year (`equipment.x.workSince`). Part: how often it was replaced in six months (`part.x.workSince`, `workIncludingChildren`). Class: `workByClass` and `issuesByClass` in `equipmentGraphSelect`. This is the goal in the overview, and it makes the panel useful before any editing exists. The graph already holds the data.
2. **Usage counts on every row** (read-only). "12 issues, 3 replacements" next to each item, from `issues[]` and `work[]`. It also exposes duplicates: two "Truck 8" rows with one issue each.
3. **Detail editor under the list (done; tried by hand).** Selecting a row opens a form for the editable fields: class label; equipment number, model, serial, parent and retired; part name, parent and retired. (Brands on parts were dropped 2026-12-19, along with the field.) Saves with an explicit Save button, not on blur. Needs the existing `save` ops only, so no new server code, but remember an optional property left out of a save is removed from storage, so an edit sends the whole record.
4. **Tree view instead of a flat list (done, with filter and drag to reparent; tried by hand).** Equipment nests by `parentEquipmentKey`, parts by `parentPartKey`: show Spray Rig 8 indented under Truck 8. Drag to reparent, guarded by `wouldCreateCycle` (`src/app/equipment/_lib/`); a part's parent must share its class. Reuse `partPathLabel` and the work-tree helpers in `graph/_lib/workTree.ts`.
5. **Retire, not delete.** `retired?: boolean` now exists on equipment, parts and classes (data layer and pickers done; the detail editor sets it). Retired equipment, classes and parts are hidden from the target picker, part picker and create dialog unless they are the current choice; duplicate checks still count retired records. A save that omits `retired` clears it, so an edit sends the whole record. For errant entries there is also **Delete...** on each editor (a typed-confirmation dialog; cascade for the tree, block for history; rules in `src/app/equipment/deletion/equipmentDeletionRegistry.ts`). Retire is still the normal way.
6. **Merge duplicates** (riskiest, last). Merge keeps one record and re-points issues, work lines and children of the other. Needs a server op that rewrites keys across the issue collection; the delete graph now exists, so removing the merged-away record is a `remove`. This is the real fix for open questions 2 and 12. Leave it until duplicates show up in real use.

   **Built 2026-12-19 for parts** (unit tested for the rules, the slices and the draft carry-over; the server op has not been run against a real database and the dialog has not been tried by hand). Files: `part/partMergeLogic.ts` (`partMergeProblem`, shared by server and dialog), `part/partMergeQueries.ts` (server: `assessPartMerge`, `mergeParts`), the `assessMerge` and `merge` ops in `part/api/route.ts`, `mergePart` in `partSlice.ts`, and `inbox/_components/MergePartButton.tsx` (button and dialog, on `PartDetail`). A merge is not a transaction: a failure part-way leaves the part that goes with nothing pointing at it, and running it again finishes it. After a merge the panel's selection, the last pick and any unsaved work line that named the old part follow it to the survivor, and the issues are reloaded. The survivor picker lists the other active parts of the class, so a retired part is never the survivor. Equipment and classes are not built.

   Decided 2026-12-19:
   - **Kinds:** parts first. Equipment only if duplicates show up (the class + number check makes them rare). Classes are not merged: it would also mean re-pointing parts, equipment and class-only issues and joining two part trees.
   - **Permission:** no new verb (the system has read, write and delete). Merge removes a record and rewrites history, so it is gated on the resource's `delete` (`parts.delete`), like `assessRemove` and `remove`. Cascades across resources already sit under one `delete`. Superusers only until the step 6 bundles. Open detail: whether an op can require two capabilities.
   - **Server:** a `merge` op re-points `partWork[].partKey` across issues and children's `parentPartKey` (both parts in one class), then removes the merged-away part through `remove`. An `assessMerge` op gives the preview, like `assessRemove`.
   - **UI:** a "Merge into..." button on `PartDetail` beside "Delete...", hidden without the capability. Not a drag gesture, since drag means reparent. A dialog modelled on `DeleteEntityDialog`: pick the survivor from the other parts of the same class (not the part or its own subtree), see the preview ("12 work lines on 4 issues move, 2 sub-parts move"), then Merge. **The survivor keeps its own name. No typed confirmation**: a merge is unlikely to happen by accident, since it takes a deliberate pick in a dialog. A name clash among moving sub-parts blocks the merge (merge those two first). Afterwards the panel selects the survivor and reveals it in the tree.
   - **Later, optional:** a "Possible duplicates" filter on the Parts tab (names equal ignoring case and spaces).
7. **Inline create (done as the Add New mode; tried by hand).** The create form is shown inline in the bottom pane, so creating is not limited to the issue form.
8. **Scroll to the selection (done in `SelectableList`).** When a pick changes the selection, scroll the list so the row is visible. Small; needed once lists are long.

## History reports (built, tried by hand)

Built: `ManageMode` has `reports`; `ReportsPane` lists a trigger per lens for the selected row, `ReportDialog` shows the table. Details that were decided while building:
- Default window is 6 months; the window and the nested switch are kept while the Reports mode is open (component state, not the store). The nested switch defaults on and only shows when the scope has something nested.
- An issue counts on the day its request was filed. A work line counts on `performedOn`. An issue counts on a part through its work lines (done or not); the by-part tree counts distinct issues, so one issue with lines on a hose and its swivel is one issue on the hose reel. A line with no work type yet is not work or cost, and is left out of Raw lines. Issues with no line in view get a "No part recorded" row. Raw lines show Part notes and Notes.
- A class covers its units (and, with the switch on, what they carry), plus class-only work. "No equipment record" is its own row in by-equipment.
- By equipment: a class lists every unit including untouched ones (retired units only if they have activity); with the switch on, a rig's work counts toward the truck carrying it. An equipment lists itself ("itself") and what it carries. Offered for an equipment only when it carries something, and for a part always.
- By part rolls each row up over its sub-parts (counting each issue once per row); in a part scope the tree starts at that part. Issues with no part line in view get a last "No part recorded" row.
- Cost is the sum of prices; lines of a type that takes a price but has none show "n of m priced" in amber.
- Row names lead to that record (selecting it in the panel); Back in the dialog returns. If the new scope lacks the open lens, the first lens shows.
- **By work type and by vendor** (built 2026-12-19, unit tested, not yet tried by hand): the same columns as the other tables over finished lines only. An issue counts once per row. By work type has one row per type in the form's order. By vendor is biggest spend first (vendors match ignoring case), and its totals cover only lines that have a vendor, so the rows add up to the total. Offered for every scope.
- **Days between repeats** (built 2026-12-19, unit tested, not yet tried by hand): for a class or a part. A repeat is the same part on the same unit (or on the class when there is no equipment record), with work type `fixed`, `replaced` or `vendorRepair`. `serviced` is not a repeat, since routine work is meant to recur. A part on a unit needs two lines to have a gap, so a first time shows no row. Per row: lines, shortest, average, longest, days since the last. Shortest average first. The totals row pools every gap, which is the class-wide figure. The window only narrows which lines are compared, so "All time" gives the truest gaps. Not offered for an equipment, since a unit's parts are already in by part.
- With the temporary sample data on (`returnSampleData`, `90_cleanupPhase.md`) these are worth a look: Spray Rig class, by equipment (Rig 3 first), by part (Hose Reel above Swivel), 6 months vs all time (4 vs 8 swivels: Rig 3 three and Rig 4 one in six months); Truck 8 with the switch off and on; the Swivel part, by equipment (Rigs 3, 1, 4); Push Spreader class (no equipment record row); drill from a row and Back.

Original design:

The selected row sets the scope, and a few lenses cut it. Different questions need different groupings, so each lens is its own report; cost is a column in all of them (price on `replaced` and `vendorRepair` lines, shown as "n of m priced" so a total is never silently low).

- **Scope:** a class (its issues, and work on its equipment or parts; class-only equipment included), an equipment (its own, with an **include nested equipment** switch in the report when it carries others: a truck alone, or the truck with its onboard rigs), or a part (every work line on it across all equipment, with an **include sub-parts** switch).
- **Window:** 30 days, 6 months, this year, all time.
- **Starter lenses:** over time (by month); by equipment (which trucks or rigs need the most work); by part (rolled up the part tree: how many swivels to keep on hand); raw lines (newest first). Added 2026-12-19: by work type, by vendor, days between repeats (below). Open and aging was dropped: it is a to-do list, not a history.
- **Questions they answer:** how often am I working on trucks (class, over time); which trucks most (class, by equipment); how often do I replace the swivel on spray rigs, and which rig is the problem (class, by part, then by equipment).
- **Drill-down:** report rows select that class, equipment or part in the panel and reopen the report at the new scope.
- **UI:** a Reports mode in the bottom pane lists titled triggers worded as questions; each opens a centered dialog with one table, since the corner is too small for tables.
- **Logic:** pure functions in `inbox/_lib/historyReports.ts` (work entries and issues in, rows out), unit tested.
- **Data to judge them:** temporary sample set in `src/app/equipment/_sample/` behind `returnSampleData` (`90_cleanupPhase.md`): nested rigs, Rig 3's swivel replaced six times, a rig moved from a retired truck, class-only issues, every request status.

## Open points

- What does the panel show for a selected item with no history yet? (Probably just its fields, empty history message.)
- Should a click in the panel ever set the `last*` pick, or may it only set `selected*`? Now: selection only, because `last*` means "chosen for an issue".
- Does the panel, with the edits above, need its own write gate? Editing the trees uses the existing `equipmentClasses`, `parts` and `equipment` write capabilities, so probably not.
- Should a pick in the issue form also switch the tab when Kevin has deliberately gone to another tab? Now: yes, always.
- A refused drop shows only the not-allowed cursor, with no reason. Is that enough?
- Native drag on a button inside a draggable row is untested in Firefox.
- Retiring a parent keeps its active children reachable in the tree (a retired parent is shown while something active is nested in it), so a retired truck does not hide a live Spray Rig.

## How to proceed

Use it on real data first (the checklist at the end of `04_screens.md`) and note what is awkward. Then merge, only when duplicates show up (there is no real data yet). Try the three new lenses by hand first: seed a few lines, since the sample data is off. Update this file and the status in `00_overview.md` as each lands.
