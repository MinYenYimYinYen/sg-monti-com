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
- `IssueForm`: target (equipment or class), optional part, shop comment. Exactly one of `equipmentKey` / `classKey` is sent, whichever column the choice came from. An edit keeps `closedOn` and `partWork`, because a save that omits them removes them. A closed issue is read-only (closing is step 5b).
- **Status.** The selected note shows its badge, an **Acknowledge** button (while submitted) and a **Close request** button (until closed), both only with `maintenanceIssues.write`. When every issue is closed the Close button turns solid with a hint; closing is never automatic. Filters: New = submitted, Acknowledged = acknowledged with no issues, In Process = acknowledged with issues, All Open = all three. Pure filtering is `requestsByFilter` in `_lib/inboxLogic.ts`.
- **Three columns.** Requests (left, unchanged), the selected note and its issues (centre), and `ManageEntitiesPanel` (right, centre and right share the width evenly): tabs Equipment, Equipment Classes, Parts, rendering `ManageEquipment`, `ManageClasses`, `ManageParts` (each a selectable list so far; editing is 5d). State is `inboxWorkspaceSlice` (`inbox/inboxWorkspaceSlice.ts`, selectors in `inboxWorkspaceSelect.ts`): `last{Equipment,Class,Part}Key` is set when Kevin chooses something in the issue form (`IssueForm` dispatches `pickEquipmentForIssue`, `pickedClass`, `pickPartForIssue`), and `selected*Key` is what the panel shows. A pick sets both and switches the tab; selecting in the panel moves only the selection. Equipment and parts bring their class along, so the Classes tab follows. What the panel will do beyond lists (history, editing, retire, merge) is in `05_EntityManagement.md`.
- The issue key is minted once per new form. Issues cannot be removed (open question 14).

## Target picker and create dialog

`_components/TargetPicker.tsx`, `_components/CreateDialog.tsx`, `useCreateOnTheFly.ts`. The data module rules that matter: no uniqueness is checked by the server, `classKey` never changes, a part's parent must share its class, and `equipmentId` is a whole number from 1.

**Picking.** One popup, one search box, two columns: Equipment and Equipment Classes. Typing narrows both. Up and Down move in the active column; Right at the end of the text, or Left at its start, switches column. Enter picks. Tab takes the highlighted row (when text was typed) and moves on; **Tab never creates and never opens the dialog**. Below the columns an `Add "text"…` row is reached with Down past the last row, and is the only row when nothing matches. **Enter or a click on it opens the dialog.** Retired equipment is hidden unless it is the current choice. Equipment sorts by number.

**Reading the text** (`parseEquipmentText` in `_lib/targetPickerLogic.ts`; a guess, never a decision, every part is editable in the dialog):
- A word of digits only is a number ("8", not "8A"). The words before it are the class name: an existing class if it matches exactly (any case), else a new class to make.
- Words after the last number are another piece of equipment with the same number, nested in the one before. "Truck 8 Spray Rig" is Truck 8 and Spray Rig 8 in it. "Truck 8 Spray Rig 3" is Spray Rig 3 in Truck 8. Further unnumbered words keep chaining.
- No number at all is a class name ("Sprayer"). A lone number is equipment with a blank class.
- A class name that contains a number ("Toro 2000") splits at it; correct it in the dialog (open question 15).

**The dialog.** Equipment | Class tabs (shadcn `Tabs`).
- **Equipment:** compact rows (class, number, remove), "Add row", and a note under each row: new, new and in the previous row, or already exists (then it is reused, not made again). "First row is in (optional)" holds existing equipment. A class that does not exist is made on Save just before the equipment that needs it (the same new label across rows is one class). Rows save in order, each in the one above. The dialog returns the **last row**, which becomes the issue's target.
- **Class:** one name.
- **Parts** (opened from the part picker, no tabs): see below.
- Save is refused with a one-line reason for a duplicate (same class label; same class and number, retired included; same part name under the same parent), a missing class or number, or two identical rows.
- A failed save keeps the dialog open (the error is already shown). What saved is kept, so a retry continues instead of repeating. Esc cancels and writes nothing; cancelling closes the picker and drops the typed text.
- Model and serial numbers are not asked at creation. Nothing sets them until 5d.

## Parts by path

The part picker (a `Combobox`) lists the issue's class's parts as paths ("Wheels > Back Left > Tire"). It is disabled until a target is chosen, because a part needs its class.
- Text without `>` is a word match over the whole path.
- Text with `>` is a path (`filterPartPaths` in `_lib/inboxLogic.ts`): each typed name must match the option's name at the same depth (word match), children of a match stay listed, the exact path is first.
- **Enter with a `>`** (`createOnEnter`): if any part on the path does not exist, the dialog opens even when a row is highlighted; if the whole path exists, Enter picks it. Without a `>`, Enter picks the highlighted row, and a new top-level part is reached with Down to the add row.
- The part dialog lists only the missing names (`resolvePartPath` finds the deepest part that exists), each in the one above, with "First part is in" prefilled to that existing part. The last row becomes the issue's part. A part name cannot contain `>`.

## Where the code is

| What | Where |
|---|---|
| Pure reading and guards (tested) | `src/app/maintenance/inbox/_lib/targetPickerLogic.ts` (`parseEquipmentText`, `chainProblem`, `findExistingEquipment`, `canCreate*`, `parsePartPath`, `resolvePartPath`, `partPathNeedsCreate`, `splitColumns`), `_lib/inboxLogic.ts` (`requestsByFilter`, `partPathLabel`, `partsForClass`, `filterPartPaths`) |
| Tests | `src/__tests__/equipment/inbox/`, `src/__tests__/equipment/equipment/equipmentSchema.test.ts`, plus the graph and issue schema tests |
| Create saves | `useCreateOnTheFly.ts` (`createClass`, `createEquipment`, `createPart`); the class, part, equipment and issue save hooks resolve true or false |
| Shared UI | `src/style/components/combobox.tsx` (props `onCreate`, `filter`, `shouldCreate`, `createOnEnter`), `filterOptions.ts`, `focusAdjacent.ts`; shadcn `command.tsx` and `textarea.tsx` (new `cmdk` dependency) |

## Not tried by hand yet

The create flow (steps above) was built and unit tested but not used in a browser. Try it with the equipment collection cleared: type `Truck 8 Spray Rig` in the target picker (Enter, Enter), then a part path such as `Wheels > Back Left > Tire`, save the issue, reload.
