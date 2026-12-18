# Equipment maintenance: entity management

How Kevin looks after the trees of equipment, classes and parts: see them, check their history, fix them, retire them. This is step 5d of `00_overview.md` plus the right-hand panel of the inbox. Detail only the next slice; the rest are ideas.

> **Agents:** read this before changing `ManageEntitiesPanel` or its three tabs, the `inboxWorkspace` state, or anything that edits, retires or merges equipment, classes or parts. For the screen around it read `04_screens.md`; for the data rules read `01_dataRequirements.md`.

## What exists

Built and unit tested, **not tried by hand**. The inbox has three columns: requests, the selected note and its issues, and `ManageEntitiesPanel`, cut in half so each half scrolls on its own.

- **Top half:** the entity tabs (Equipment, Equipment Classes, Parts), `ListToolbar` (filter box and "Show retired" switch, filter kept per tab) and the list. Equipment and parts are collapsed **trees** (`TreeList`, rows from `_lib/treeLogic.ts`); parts sit under a header per class; classes are a flat list. Every row has a muted usage hint (`usageHint`, `_lib/inboxLogic.ts`: "3 issues, 1 work line", rolled up while a node is collapsed), which also exposes duplicates. A pick in an issue, or anything created or dragged, opens the tree down to its row and scrolls to it. Rows can be dragged to reparent (native HTML5): equipment onto equipment or the top-level strip, a part onto a part of its class, its class header or the strip. A refused target never accepts the drop. Keys: Up and Down move and select, Right opens, Left closes or goes to the parent.
- **Bottom half:** `ManageModePane` with a mode tab strip. **Edit Details** shows `EquipmentDetail` (number, model, serial, carried by, retired), `ClassDetail` (name, retired) or `PartDetail` (name, sits in, retired) for the selected row. Each has an explicit Save that sends the whole record, shows the reason when refused (`_lib/manageEditLogic.ts`: duplicate number or name, loops, wrong class), and is hidden without the write capability. Parent lists leave out the record and everything under it. Brands are not editable yet. **Add New** shows the create form for the tab's kind, inline (the same `CreateForm` as the dialog; a part picks its class first); what it makes becomes the selection and the pane returns to Edit Details.

State is `inbox/inboxWorkspaceSlice.ts` with selectors in `inboxWorkspaceSelect.ts`:
- `last{Equipment,Class,Part}Key`: the last thing Kevin chose for an issue. Set from `IssueForm` (`pickEquipmentForIssue`, `pickedClass`, `pickPartForIssue` in `inboxWorkspaceThunks.ts`). Equipment and parts carry their class, so a pick sets `lastClassKey` too. The thunks read the class from the store at dispatch time, so a record created a moment ago from the dialog still resolves.
- `selected*Key`: what the panel shows. A pick sets last and selected together and switches the tab. Selecting inside the panel moves only the selection, so the last pick is not lost.
- `manageTab`, `manageMode` (`details | add`), and selectors that hydrate each key to its graph object (or null).
- Tree state: `expanded` (open node keys per tree tab; parts also hold the class header keys), `filter` (text per tab) and `showRetired`. `revealEquipment` and `revealPart` (thunks) open the ancestors of a key; the pick thunks, Add New and a drop call them.
- An empty string means nothing chosen. Reducers are tested in `src/__tests__/equipment/inbox/inboxWorkspaceSlice.test.ts`.

## Ideas

Ordered by suggestion. Items marked done are built.

1. **History for the selected item** (read-only; work lines can now be entered in the issue form (5b), and it joins the bottom pane as a new `ManageMode` value). Equipment: what was done to it this year (`equipment.x.workSince`). Part: how often it was replaced in six months (`part.x.workSince`, `workIncludingChildren`). Class: `workByClass` and `issuesByClass` in `equipmentGraphSelect`. This is the goal in the overview, and it makes the panel useful before any editing exists. The graph already holds the data.
2. **Usage counts on every row** (read-only). "12 issues, 3 replacements" next to each item, from `issues[]` and `work[]`. It also exposes duplicates: two "Truck 8" rows with one issue each.
3. **Detail editor under the list (built, not tried by hand; brands still missing).** Selecting a row opens a form for the editable fields: class label; equipment number, model, serial, parent and retired; part name, parent and brands. Saves with an explicit Save button, not on blur. Needs the existing `save` ops only, so no new server code, but remember an optional property left out of a save is removed from storage, so an edit sends the whole record.
4. **Tree view instead of a flat list (done, with filter and drag to reparent; built, not tried by hand).** Equipment nests by `parentEquipmentKey`, parts by `parentPartKey`: show Spray Rig 8 indented under Truck 8. Drag to reparent, guarded by `wouldCreateCycle` (`src/app/equipment/_lib/`); a part's parent must share its class. Reuse `partPathLabel` and the work-tree helpers in `graph/_lib/workTree.ts`.
5. **Retire, not delete.** `retired?: boolean` now exists on equipment, parts and classes (data layer and pickers done; the detail editor sets it). Retired equipment, classes and parts are hidden from the target picker, part picker and create dialog unless they are the current choice; duplicate checks still count retired records. A save that omits `retired` clears it, so an edit sends the whole record. For errant entries there is also **Delete...** on each editor (a typed-confirmation dialog; cascade for the tree, block for history; rules in `src/app/equipment/deletion/equipmentDeletionRegistry.ts`). Retire is still the normal way.
6. **Merge duplicates** (riskiest, last). Merge keeps one record and re-points issues, work lines and children of the other. Needs a server op that rewrites keys across the issue collection; the delete graph now exists, so removing the merged-away record is a `remove`. This is the real fix for open questions 2 and 12. Leave it until duplicates show up in real use.
7. **Inline create (done as the Add New mode, built, not tried by hand).** The create form is shown inline in the bottom pane, so creating is not limited to the issue form.
8. **Scroll to the selection (done in `SelectableList`).** When a pick changes the selection, scroll the list so the row is visible. Small; needed once lists are long.

## Open points

- What does the panel show for a selected item with no history yet? (Probably just its fields, empty history message.)
- Should a click in the panel ever set the `last*` pick, or may it only set `selected*`? Now: selection only, because `last*` means "chosen for an issue".
- Does the panel, with the edits above, need its own write gate? Editing the trees uses the existing `equipmentClasses`, `parts` and `equipment` write capabilities, so probably not.
- Should a pick in the issue form also switch the tab when Kevin has deliberately gone to another tab? Now: yes, always.
- A refused drop shows only the not-allowed cursor, with no reason. Is that enough?
- Native drag on a button inside a draggable row is untested in Firefox.
- Retiring a parent keeps its active children reachable in the tree (a retired parent is shown while something active is nested in it), so a retired truck does not hide a live Spray Rig.

## How to proceed

Try the manage panel by hand and note what is awkward. Then brands editing in `PartDetail`, history now that work lines can be entered, and merge only when duplicates show up in real use. Update this file and the status in `00_overview.md` as each lands.
