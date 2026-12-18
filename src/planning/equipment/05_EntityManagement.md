# Equipment maintenance: entity management

How Kevin looks after the trees of equipment, classes and parts: see them, check their history, fix them, retire them. This is step 5d of `00_overview.md` plus the right-hand panel of the inbox. Detail only the next slice; the rest are ideas.

> **Agents:** read this before changing `ManageEntitiesPanel` or its three tabs, the `inboxWorkspace` state, or anything that edits, retires or merges equipment, classes or parts. For the screen around it read `04_screens.md`; for the data rules read `01_dataRequirements.md`.

## What exists (step 5f, frame only)

Not tried by hand. The inbox has three columns: requests, the selected note and its issues, and `ManageEntitiesPanel` (tabs Equipment, Equipment Classes, Parts; `ManageEquipment`, `ManageClasses`, `ManageParts`). Each tab is a selectable list with a one-line summary of the selection. Nothing is editable yet.

State is `inbox/inboxWorkspaceSlice.ts` with selectors in `inboxWorkspaceSelect.ts`:
- `last{Equipment,Class,Part}Key`: the last thing Kevin chose for an issue. Set from `IssueForm` (`pickEquipmentForIssue`, `pickedClass`, `pickPartForIssue` in `inboxWorkspaceThunks.ts`). Equipment and parts carry their class, so a pick sets `lastClassKey` too. The thunks read the class from the store at dispatch time, so a record created a moment ago from the dialog still resolves.
- `selected*Key`: what the panel shows. A pick sets last and selected together and switches the tab. Selecting inside the panel moves only the selection, so the last pick is not lost.
- `manageTab`, and selectors that hydrate each key to its graph object (or null).
- An empty string means nothing chosen. Reducers are tested in `src/__tests__/equipment/inbox/inboxWorkspaceSlice.test.ts`.

## Ideas

Ordered by suggestion. None is decided or built.

1. **History for the selected item** (read-only, start here). Equipment: what was done to it this year (`equipment.x.workSince`). Part: how often it was replaced in six months (`part.x.workSince`, `workIncludingChildren`). Class: `workByClass` and `issuesByClass` in `equipmentGraphSelect`. This is the goal in the overview, and it makes the panel useful before any editing exists. The graph already holds the data.
2. **Usage counts on every row** (read-only). "12 issues, 3 replacements" next to each item, from `issues[]` and `work[]`. It also exposes duplicates: two "Truck 8" rows with one issue each.
3. **Detail editor under the list.** Selecting a row opens a form for the editable fields: class label; equipment number, model, serial, parent and retired; part name, parent and brands. Saves on blur. Needs the existing `save` ops only, so no new server code, but remember an optional property left out of a save is removed from storage, so an edit sends the whole record.
4. **Tree view instead of a flat list.** Equipment nests by `parentEquipmentKey`, parts by `parentPartKey`: show Spray Rig 8 indented under Truck 8. Drag to reparent, guarded by `wouldCreateCycle` (`src/app/equipment/_lib/`); a part's parent must share its class. Reuse `partPathLabel` and the work-tree helpers in `graph/_lib/workTree.ts`.
5. **Retire, not delete.** Retired equipment is already hidden from pickers unless it is the current choice. `PartDoc` has no `retired` flag yet and the class has none either: add them with this slice if Kevin needs to hide a part or class (a stored-type change, so confirm first).
6. **Merge duplicates** (riskiest, last). Merge keeps one record and re-points issues, work lines and children of the other. Needs a server op that rewrites keys across the issue collection and the relational-delete question (open question 6) before any `remove`. This is the real fix for open questions 2 and 12. Leave it until duplicates show up in real use.
7. **Inline create.** A "+" in each tab opens the existing `CreateDialog` (equipment, class or part), so creating is not limited to the issue form.
8. **Scroll to the selection.** When a pick changes the selection, scroll the list so the row is visible. Small; needed once lists are long.

## Open points

- What does the panel show for a selected item with no history yet? (Probably just its fields, empty history message.)
- Should a click in the panel ever set the `last*` pick, or may it only set `selected*`? Now: selection only, because `last*` means "chosen for an issue".
- Does the panel, with the edits above, need its own write gate? Editing the trees uses the existing `equipmentClasses`, `parts` and `equipment` write capabilities, so probably not.
- Should a pick in the issue form also switch the tab when Kevin has deliberately gone to another tab? Now: yes, always.

## How to proceed

When 5f has been tried by hand, plan slice 1 and 2 (history and counts, read-only), then 3 and 5 (editing and retire, which is 5d proper), and merge only when duplicates exist. Update this file and the status in `00_overview.md` as each lands.
