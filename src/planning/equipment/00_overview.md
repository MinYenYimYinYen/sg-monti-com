# Equipment maintenance: overview

A new feature, built from scratch (no data migration). Techs report problems with equipment; Kevin repairs it and records what was done.

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Status" and "Where we left off" (rewrite, do not append).

## Goal

A tech filling out a request writes a plain note about what is wrong ("Truck 8 is leaking everywhere"). Nothing else: the tech needs to know nothing about the data structure.

Kevin reads each request and splits it into issues, one per problem. For each issue he names the equipment (or, when the unit has no record, its class), optionally the part, does the work, records which parts were fixed or replaced, and closes it. He creates equipment, classes and parts on the fly as he needs them. His record-keeping lets him answer "how often have I replaced this swivel in six months?" and "what have I done to Truck 8's hose reel this year?"

## Modules

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `equipmentClass` | The kinds of equipment (`Truck`, `Toro`). Data, not a code union, so a class can be added without a release. Knows nothing about parts or requests |
| `part` | A library of components per class, nested (hose reel > swivel). Starts empty; Kevin adds nodes as he works |
| `equipment` | An instance the shop can tell apart, by a shop number or a serial (Truck 8, the Toro). Nests by an optional parent. Unnumbered equipment (push spreaders) has no record: issues name its class |
| `maintenanceRequest` | The tech's plain note and who filed it. Filed once, never edited |
| `maintenanceIssue` | One problem Kevin pulled from a note: the equipment or class it is about, an optional part, the work done (`partWork[]`), `closedOn?` |

Not a data module: the hydrated graph (Equipment, Part, request and issue joined, with back-references and `x` utility classes). It derives from the five modules above and is a leaf.

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [x] 1. Settle the data requirements with the user (`01_dataRequirements.md`)
- [x] 2. Data modules (class, part, equipment, request, issue), including kiosk submission for requests. Use the `data-module` skill; reference `src/app/studyDecks/`
- [x] 3. Graph selector and `x` classes (model: `makeCustomersSelector` in `src/app/realGreen/customer/selectors/centralSelectors.ts`) in `src/app/equipment/graph/`, with tests in `src/__tests__/equipment/`
- [x] 4. Tech entry screen (NavMenu entry, page, textarea, kiosk credentials). Built and tried by hand (2026-12-17)
- [ ] 5. Kevin's screens. The main risk is how fast tree maintenance is. Detail each slice when reached:
  - [x] 5a. Inbox of new requests and splitting one into issues. Built and tried by hand (2026-12-17)
  - [x] 5c. Create classes, equipment and parts from the issue form's pickers (done before 5b: the close screen can't be tried until a form can be completed). Built, not yet tried by hand
  - [ ] 5b. Close screen: work lines (`partWork`), `closedOn`, who closed (credentials on a kiosk)
  - [ ] 5d. Editing the trees: a right panel (or other tool) for rename, reparent, retire, brands, model and serial numbers, equipment nesting, and cleaning up duplicates (open question 2). Design after using 5c
- [ ] 6. Hard-code the `maintenanceRequest` and `maintenanceExecution` bundles (last, once every feature exists)

## Where we left off

**Do first:** try 5c by hand (empty collections: create a class, equipment and a part path from the issue form), then 5b (close screen, with `closedBySaId` and kiosk credentials). Detail 5b when reached.

**Step 5c built (fourth version, not yet tried by hand):** the issue form's target is one `TargetPicker` (`src/app/maintenance/inbox/_components/`) with two columns, Equipment and Equipment Classes; the column a row sits in decides whether `equipmentKey` or `classKey` is sent. Typing narrows both columns; Tab keeps its ordinary job (it still takes a highlighted row). One `Add "text"…` row sits below the columns (reached with Down past the last row, the only row when nothing matches); **Enter or a click on it opens `CreateDialog`**. **`equipmentId` is now a whole number from 1** (zod, Mongoose, types), so `parseEquipmentText` can read the text safely: a word of digits is a number and the words before it are the class name (exact match with an existing class, else a new class to make); words after the last number are another piece of equipment with the same number nested in the one before. "Truck 8 Spray Rig" is Truck 8 plus Spray Rig 8 in it; "Truck 8 Spray Rig 3" is Spray Rig 3 in Truck 8; no number means a class ("Sprayer"). The dialog has Equipment | Class tabs (shadcn `Tabs`, no radios) and shows the equipment as compact rows (class, number, remove), with "Add row", a note under each row saying whether it is new, in what, or already exists (then reused), and an optional "first row is in" equipment. A class that does not exist is made on Save just before the equipment; rows save in order, each in the one above; a failed save keeps the dialog open and a retry reuses what saved. It returns the last row as the issue's target. **Parts are typed as a path with `>`** ("Wheels>Back Left > Tire"): the part picker narrows by level as it is typed (`filterPartPaths`, children of a match stay listed, the exact path first), and when any part on the path does not exist, **Enter opens the dialog even if a row is highlighted** (`createOnEnter`); if the whole path exists Enter picks it. The part dialog lists only the missing names as rows, each in the one above, with "First part is in" prefilled to the deepest part that exists (`resolvePartPath`); rows save in order and a failure keeps the dialog open with what saved moved into "First part is in". Text without `>` is one row. A part name cannot contain `>`. Duplicates are refused in the dialog because the server checks no uniqueness. Model and serial numbers are not asked here (5d, editing). Pure logic is in `_lib/targetPickerLogic.ts` (tested, with `equipmentSchema.test.ts`); `useCreateOnTheFly` has `createClass`, `createEquipment`, `createPart`. Cancelling closes the picker and drops the typed text. Classes stay flat; only equipment and parts nest. A class name that contains a number ("Toro 2000") splits at it and is corrected in the dialog. Equipment saved earlier with text ids must be deleted or converted by hand.

**Step 5a built:** `/maintenance/inbox` (`src/app/maintenance/inbox/`), gated on read of all five resources, with "Request Inbox" in the Maintenance nav. `InboxWorkspace` lists requests by status (default New); `IssueForm` saves one issue (equipment or class, optional part, comment) and keeps `closedOn` and `partWork` on an edit. `useInboxDeps` loads the five modules. New shared components: `Combobox` (`src/style/components/combobox.tsx`, filter in `filterOptions.ts`), and shadcn `command` and `textarea` (adds the `cmdk` dependency). `useMaintenanceIssues().saveMaintenanceIssue` now resolves true or false. Pure helpers are in `_lib/inboxLogic.ts`, tested in `src/__tests__/equipment/inbox/`. Requester names come from `authSelect.users`, which is empty unless users were loaded elsewhere, so the list may show "User {saId}". Issues cannot be removed (no remove ops). Quick-entry ideas (function keys): `03_quickEntryIdeas.md`.

**Step 4 built and tried by hand:** `/maintenance/report` (`src/app/maintenance/report/`), gated on `maintenanceRequests.write`, with a "Maintenance" NavMenu section. `ReportProblemForm` shows name and password only when `useSelector(authSelect.isKiosk)` (UI only; the server decides from the user document). `useSubmitMaintenanceRequest` is write-only (a tech lacks `read`, so it does not load the list). The request key is minted once per note and renewed after a successful send; the password is cleared after every attempt. The password field uses `autoComplete="new-password"` to stop autofill.

**What exists:** the five data modules under `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/` (each: Types, Const, Schema, Model, api/Contract + route, Slice, Select, use* hook; Logic where needed). Ops are `getAll` and `save` only. Slices are registered in `src/store/reducers/index.ts`. The `equipment` permission group (`src/permission/groups/equipment.ts`) has resources `equipmentClasses`, `parts`, `equipment`, `maintenanceRequests`, `maintenanceIssues`, all read/write. The graph (`src/app/equipment/graph/`) is built by `_lib/buildEquipmentGraph.ts` (pure, three phases) with `_lib/workTree.ts` helpers, `classes/*Utils.ts` and `equipmentGraphSelect.ts`. `tsc --noEmit` is clean and `npx vitest run src/__tests__/equipment` passes (graph and issue schema). The tech entry screen has been tried by hand; Kevin's screens do not exist yet.

**Kiosk:** the shop PC is a logged-in kiosk user (`isKiosk`). On insert, `maintenanceRequest/maintenanceRequestAuthor.ts` requires the author's own userName/password (`verifyUserCredentials`, `src/app/auth/_lib/`, shared with `login`) and sets `reportedBySaId` to that user. Normal sessions need none.

**Decisions in force:**
- A request is insert-only: `techComment` and `reportedBySaId` never change, and a repeat save of the same key returns the stored request.
- Every issue names exactly one of `equipmentKey` or `classKey`. Equipment's class is the issue's class, so `classKey` is never stored beside it. `partKey` is optional and plays no part in class resolution. `Equipment` stays strict (`equipmentId` required).
- Closing an issue records who: `closedBySaId?` on the issue, with the closer's credentials on a kiosk session (same check as filing a request). Not built yet (step 5b).
- A work line may name no equipment. Its part gives the class, so class history needs no equipment record.
- Saves check that every key they name exists. The graph also skips keys that point at nothing, as a defensive measure only: equipment and parts are retired, not deleted.
- The hydrated line is `PartWorkEntry` (the stored line keeps the name `PartWork`). Classes stay plain `EquipmentClassDoc`. `equipment.x.partTree` is computed on demand.
- No `remove` ops, so no `delete` verb and no relational-delete registry yet (add both together).
- An optional property left out of a save is removed from storage.
- New capabilities are held by superusers only until the bundles exist (step 6).

**Not built:** Kevin's shop screens, login throttling (none exists anywhere; open question 11), the bundles, remove ops.

**Awaiting the user's confirmation:** none.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills.
- Keep this file short. Put detail in other planning files.
- Stored types stay minimal. Add properties as they come up.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `01_dataRequirements.md` | Before changing or implementing any data module in the plan, and when planning anything touching its data, deletion or access |
| `02_openQuestions.md` | Before building a piece in the plan, and when a question there is answered |
| `03_quickEntryIdeas.md` | When starting the quick-entry optimization, or when a screen's keyboard flow is being designed |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to clean up |
