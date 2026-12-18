# Equipment maintenance: built screens

How the screens that exist work, and where their code is. Detail lives here so `00_overview.md` stays short.

> **Agents:** read this before changing a screen, the target picker, or the create dialog. The manage panel on the right of the inbox is detailed in `05_EntityManagement.md`. For the data behind them read `01_dataRequirements.md`.

## Tech entry: `/maintenance/report`

`src/app/maintenance/report/`, gated on `maintenanceRequests.write`, under a "Maintenance" NavMenu section.

- `ReportProblemForm`: one note box. Name and password appear only when `useSelector(authSelect.isKiosk)`. That flag shapes the UI only; the server decides from the user document and requires credentials on a kiosk session regardless.
- `useSubmitMaintenanceRequest` (`src/app/equipment/maintenanceRequest/`) is write-only: a tech lacks `read`, so it must not load the list the way `useMaintenanceRequests` does. It resolves true or false.
- The request key is minted once per note and renewed after a successful send, so sending the same note twice files nothing new. The password is cleared after every attempt and uses `autoComplete="new-password"` (the user name field has its own `name`) to discourage autofill. Turning off password saving in the kiosk's browser profile is still advised.
- Tried by hand and working (2026-12-17).

## Kevin's inbox: `/maintenance/inbox`

`src/app/maintenance/inbox/`, "Request Inbox" in the same nav section. The page nests five `GatedPanel`s (read on requests, issues, equipment, parts, classes). Saving is checked by the form (`maintenanceIssues.write`).

- `InboxWorkspace`: requests on the left with a status filter (New, Acknowledged, In Process, All Open, Closed; default All Open) and a status badge on every row, the selected note and its issues on the right. `useInboxDeps` loads the five modules once and returns the save functions. Requester names come from `authSelect.users` (empty unless loaded elsewhere), so the list may show "User {saId}" (open question 13).
- `IssueForm`: target (equipment or class), optional part, shop comment. Exactly one of `equipmentKey` / `classKey` is sent, whichever column the choice came from. Below them, the work done: any number of lines added with **Add Part** (part picker, Fixed or Replaced, date, optional vendor and price, remove). A new line starts with the issue's equipment, today, and (first line only) the issue's part; its work type is left for Kevin. Edits are a Redux draft (`issueDrafts`, `_lib/issueDraftLogic.ts`), so Save is disabled while the form matches the stored issue or lacks what a save needs (a target; each line a part, a work type and a date; a price of 0 or more), and the reason shows under the fields. **Discard changes** (or Cancel on a new issue) drops the draft. **Close issue** acts on the stored issue and waits for a clean draft; a closed issue collapses to its comment with a green check and **Re-open**. On a kiosk session both ask for the person's own login in a dialog (`useKioskSignInDialog`); `closedBySaId` records who. The server's `save` never touches the closure and refuses a closed issue.
- **Status.** The selected note shows its badge, an **Acknowledge** button (while submitted) and a **Close request** button (until closed), both only with `maintenanceIssues.write`. The Close request button is disabled while any issue is open and turns solid with a hint once every issue is closed; closing is never automatic. Close request is signed like closing an issue: on a kiosk session it opens the sign-in dialog and records `closedBySaId`; Acknowledge is not signed. A sign-in covers one act only (no session, nothing stored), so every close asks again. Filters: New = submitted, Acknowledged = acknowledged with no issues, In Process = acknowledged with issues, All Open = all three. Pure filtering is `requestsByFilter` in `_lib/inboxLogic.ts`.
- **Three columns.** Requests (left, unchanged), the selected note and its issues (centre), and `ManageEntitiesPanel` (right, centre and right share the width evenly), cut in half vertically so each half scrolls on its own: the top has the entity tabs Equipment, Equipment Classes, Parts over their list. Equipment and parts are **trees** (`TreeList`, rows from `_lib/treeLogic.ts` `buildTreeRows`): equipment nests by what carries it, parts nest under a header per class, classes stay a flat list. Trees start collapsed; a pick in an issue (`revealEquipment`, `revealPart`) or anything created opens the way down to its row. A filter box and a "Show retired" switch (`ListToolbar`, state per tab in the slice) sit above the list; a filter keeps matches with their ancestors, opened. Retired rows are hidden unless the switch is on or the row is selected (or something shown is nested in it). Rows can be **dragged** (native HTML5, no library) onto another row to reparent: equipment onto equipment or the top-level strip; a part onto a part of its class, its class header or the strip. A refused target (loop, other class, name clash, no change) never accepts the drop (`equipmentDropProblem`, `partDropProblem` in `manageEditLogic.ts`, the same rules as the editor). Keys: Up/Down move and select, Right opens, Left closes or goes to the parent. The save is the whole record (`equipmentReparentParams`, `partReparentParams`), the bottom is `ManageModePane` with a mode tab strip (Edit Details, Add New; history later) over the editor for the selected row or, in Add New, the create form for the tab's kind (the same `CreateForm` as the dialog, inline: equipment chain, class name, or parts after picking their class). What is made becomes the selection and the pane returns to Edit Details. The selected row scrolls into view in the list (`SelectableList`). State is `inboxWorkspaceSlice` (`inbox/inboxWorkspaceSlice.ts`, selectors in `inboxWorkspaceSelect.ts`): `last{Equipment,Class,Part}Key` is set when Kevin chooses something in the issue form (`IssueForm` dispatches `pickEquipmentForIssue`, `pickedClass`, `pickPartForIssue`), and `selected*Key` is what the panel shows. A pick sets both and switches the tab; selecting in the panel moves only the selection. Equipment and parts bring their class along, so the Classes tab follows. What the panel will do beyond lists (history, editing, retire, merge) is in `05_EntityManagement.md`.
- The issue key is minted once per new form. An issue, a request, equipment, a class or a part can be deleted from a quiet **Delete...** button (only with that resource's `delete` capability): `DeleteEntityDialog` warns that it is permanent and that retiring is usually wanted, lists what goes with it, refuses while history blocks it, and keeps Delete disabled until the record's name (or DELETE) is typed.

## Target picker and create dialog

`_components/TargetPicker.tsx`, `_components/CreateDialog.tsx`, `useCreateOnTheFly.ts`. The data module rules that matter: no uniqueness is checked by the server, `classKey` never changes, a part's parent must share its class, and `equipmentId` is a whole number from 1.

**Picking.** One popup, one search box, two columns: Equipment and Equipment Classes. Typing narrows both. Up and Down move in the active column; Right at the end of the text, or Left at its start, switches column. Enter picks. Tab takes the highlighted row (when text was typed) and moves on; **Tab never creates and never opens the dialog**. Below the columns an `Add "text"…` row is reached with Down past the last row, and is the only row when nothing matches. **Enter or a click on it opens the dialog.** Retired equipment and retired classes are hidden unless they are the current choice (the part picker hides retired parts the same way). Equipment sorts by number.

**Reading the text** (`parseEquipmentText` in `_lib/targetPickerLogic.ts`; a guess, never a decision, every part is editable in the dialog):
- A word of digits only is a number ("8", not "8A"). The words before it are the class name: an existing class if it matches exactly (any case), else a new class to make.
- Words after the last number are another piece of equipment with the same number, nested in the one before. "Truck 8 Spray Rig" is Truck 8 and Spray Rig 8 in it. "Truck 8 Spray Rig 3" is Spray Rig 3 in Truck 8. Further unnumbered words keep chaining.
- No number at all is a class name ("Sprayer"). A lone number is equipment with a blank class.
- A class name that contains a number ("Toro 2000") splits at it; correct it in the dialog (open question 15).

**The dialog.** Equipment | Class tabs (shadcn `Tabs`).
- **Equipment:** compact rows (class, number, remove), two buttons, **Add Row** (another at the same level: copies the last row's class, counts the number up and selects it, so Truck 1, 2, 3 go in side by side) and **Add Child** (nested in the row above: blank class, number copied and selected, for Spray Rig 8 in Truck 8), and a note under each row: new, new and in the row above (nested rows are indented), or already exists (then it is reused, not made again). "Rows that are not nested are in (optional)" holds existing equipment. Rows read from typed text start as a chain (each after the first nested). A class that does not exist is made on Save just before the equipment that needs it (the same new label across rows is one class). Rows save in order: a nested row in the one above, any other in the optional parent. The dialog returns the **last row**, which becomes the issue's target.
- **Class:** one name.
- **Parts** (opened from the part picker, no tabs): see below.
- Save is refused with a one-line reason for a duplicate (same class label; same class and number, retired included; same part name under the same parent), a missing class or number, or two identical rows.
- A failed save keeps the dialog open (the error is already shown). What saved is kept, so a retry continues instead of repeating. Esc cancels and writes nothing; cancelling closes the picker and drops the typed text.
- Model and serial numbers are not asked at creation. The manage panel's editor sets them (`05_EntityManagement.md`).

## Parts by path

The part picker (a `Combobox`) lists the issue's class's parts as paths ("Wheels > Back Left > Tire"). It is disabled until a target is chosen, because a part needs its class.
- Text without `>` is a word match over the whole path.
- Text with `>` is a path (`filterPartPaths` in `_lib/inboxLogic.ts`): each typed name must match the option's name at the same depth (word match), children of a match stay listed, the exact path is first.
- **Enter with a `>`** (`createOnEnter`): if any part on the path does not exist, the dialog opens even when a row is highlighted; if the whole path exists, Enter picks it. Without a `>`, Enter picks the highlighted row, and a new top-level part is reached with Down to the add row.
- The part dialog lists only the missing names (`resolvePartPath` finds the deepest part that exists), each nested in the one above, with "Parts that are not nested are in" prefilled to that existing part. The part form has the same Add Row and Add Child buttons (`partRowsProblem` checks sibling names). The last row becomes the issue's part. A part name cannot contain `>`.

## Where the code is

| What | Where |
|---|---|
| Pure reading and guards (tested) | `src/app/maintenance/inbox/_lib/targetPickerLogic.ts` (`parseEquipmentText`, `chainProblem`, `findExistingEquipment`, `canCreate*`, `parsePartPath`, `resolvePartPath`, `partPathNeedsCreate`, `splitColumns`), `_lib/inboxLogic.ts` (`requestsByFilter`, `partPathLabel`, `partsForClass`, `filterPartPaths`) |
| Tests | `src/__tests__/equipment/inbox/`, `src/__tests__/equipment/equipment/equipmentSchema.test.ts`, plus the graph and issue schema tests |
| Create saves | `useCreateOnTheFly.ts` (`createClass`, `createEquipment`, `createPart`); the class, part, equipment and issue save hooks resolve true or false |
| Shared UI | `src/style/components/combobox.tsx` (props `onCreate`, `filter`, `shouldCreate`, `createOnEnter`), `filterOptions.ts`, `focusAdjacent.ts`; shadcn `command.tsx` and `textarea.tsx` (new `cmdk` dependency) |

## Not tried by hand yet

The create flow (steps above) was built and unit tested but not used in a browser. Try it with the equipment collection cleared: type `Truck 8 Spray Rig` in the target picker (Enter, Enter), then a part path such as `Wheels > Back Left > Tire`, save the issue, reload.

The manage panel (`05_EntityManagement.md`) is also untried: in `/maintenance/inbox` check that the lists start collapsed and open on a pick, the filter and "Show retired", drag Spray Rig 8 onto Truck 9, onto its own child (refused) and onto the top-level strip, a part onto a part of another class (refused) and onto its class header, the editors' Save, Add New for each tab, and in the create form Add Row three times (siblings) then Add Child (nested). Reload after a drag to confirm it was saved.
