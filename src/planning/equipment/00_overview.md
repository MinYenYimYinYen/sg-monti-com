# Equipment maintenance: overview

A new feature, built from scratch (no data migration). Techs report problems with equipment; Kevin repairs it and records what was done.

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Status" and "Where we left off" (rewrite, do not append).

## Goal

A tech filling out a request writes a plain note about what is wrong ("Truck 8 is leaking everywhere"). Nothing else: the tech needs to know nothing about the data structure.

Kevin reads each request and splits it into issues, one per problem. For each issue he names the equipment (or, when the unit has no record, its class), adds a line for each part he works on (what was done, when, and any vendor and price), and closes it. He creates equipment, classes and parts on the fly as he needs them. His record-keeping lets him answer "how often have I replaced this swivel in six months?" and "what have I done to Truck 8's hose reel this year?"

## Modules

> **Agents:** read `01_dataRequirements.md` before changing or implementing any module below.

| Module | Responsibility |
|---|---|
| `equipmentClass` | The kinds of equipment (`Truck`, `Toro`). Data, not a code union, so a class can be added without a release. Knows nothing about parts or requests |
| `part` | A library of components per class, nested (hose reel > swivel). Starts empty; Kevin adds nodes as he works |
| `equipment` | An instance the shop can tell apart, by a shop number or a serial (Truck 8, the Toro). Nests by an optional parent. Unnumbered equipment (push spreaders) has no record: issues name its class |
| `maintenanceRequest` | The tech's plain note and who filed it, plus its status (`submitted`, `acknowledged`, `closed`). The note is filed once and never edited; only the status moves |
| `maintenanceIssue` | One problem Kevin pulled from a note: the equipment or class it is about and his notes, and the parts worked on (`partWork[]`: each line names a part, and what was done once known), `closedOn?` |

Not a data module: the hydrated graph (Equipment, Part, request and issue joined, with back-references and `x` utility classes). It derives from the five modules above and is a leaf.

## Workflow and status

Mark `[x]` when done. Detail only the next step or two.

- [x] 1. Settle the data requirements with the user (`01_dataRequirements.md`)
- [x] 2. Data modules (class, part, equipment, request, issue), including kiosk submission for requests. Use the `data-module` skill; reference `src/app/studyDecks/`
- [x] 3. Graph selector and `x` classes (model: `makeCustomersSelector` in `src/app/realGreen/customer/selectors/centralSelectors.ts`) in `src/app/equipment/graph/`, with tests in `src/__tests__/equipment/`
- [x] 4. Tech entry screen `/maintenance/report`. Tried by hand (2026-12-17)
- [ ] 5. Kevin's screens (`04_screens.md`). The main risk is how fast tree maintenance is. Detail each slice when reached:
  - [x] 5a. Inbox of new requests and splitting one into issues. Tried by hand
  - [x] 5c. Create classes, equipment and parts from the issue form (done before 5b: the close screen can't be tried until a form can be completed). Built, unit tested and tried by hand
  - [x] 5e. Request status: stored `submitted | acknowledged | closed` on the request, "in process" inferred, five inbox filters with badges, Acknowledge and Close request buttons. Built, unit tested and tried by hand
  - [x] 5b. No separate close screen; the inbox's issue form does it (`04_screens.md`): drafts in Redux with Save gated on dirty and complete, work lines with Add Part, Close issue and Re-open with `closedBySaId` (sign-in dialog on a kiosk). Built, unit tested and tried by hand
  - [x] 5f. Inbox split into three columns with `ManageEntitiesPanel` (tabs) and last/selected state (`04_screens.md`, `05_EntityManagement.md`). Tried by hand
  - [ ] 5d. Looking after the trees (`05_EntityManagement.md`). Built and tried by hand: usage counts, `retired`, the detail editor (rename, reparent, retire), Add New, trees with filter and drag to reparent, delete, and the **history reports** (Reports mode). Also built, unit tested and not yet tried by hand: the report lenses by work type, by vendor and days between repeats. Also built 2026-12-19, unit tested and not yet tried by hand: **merging duplicate parts** (`MergePartButton`, gated on `parts.delete`; design in `05_EntityManagement.md` idea 6). Remaining: merge for equipment, only if duplicates show up (open question 12 is about prevention). Brands and open-and-aging were dropped (2026-12-19)
- [ ] 6. Hard-code the `maintenanceRequest` and `maintenanceExecution` bundles (last, once every feature exists)

## Where we left off

**Before the real-world test (the user, not an agent):** run the one-time database rename in `90_cleanupPhase.md`. `returnSampleData` is now `false`, so the routes read the real database, where old issues still hold `shopComment` and `partKey`; until it is run, an old issue's Notes read as empty.

**Latest (2026-12-21):** equipment is typed with `>` like parts (`Truck 8 > Spray Rig`, `Toro 2000 4`; a class name cannot contain `>`), the stale unique `equipmentId_1` index was dropped from `sgSandbox` (check other databases), and the pickers' trigger is now the text box (`TargetPicker`, `Combobox`): built, typechecked, not yet tried by hand.

**Where it stands:** everything through 5d is built (merge only for parts). All of it was tried by hand on 2026-12-18 and 2026-12-19 and works as expected, except the three newest report lenses (by work type, by vendor, days between repeats) and part merge: unit tested only, and the merge server op has never run against a database. Brands were removed from parts on 2026-12-19. Tried by hand: the manage panel, request status, the issue form (parts only on work lines, Notes, Part Notes, pale green cards, a line may have no work type and then blocks closing), delete, the Reports mode, and reopening a picker (re-selects in the panel, prefills the search). The temporary sample data (`src/app/equipment/_sample/`, flag `returnSampleData`) is switched off and its code is kept for now. **Next:** try the three new lenses and part merge by hand (seed some lines and a misspelled duplicate part, since the sample data is off and cannot merge), the real-world test (checklist at the end of `04_screens.md`), and step 6 (the bundles).

**What exists:** the five data modules under `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/` (each: Types, Const, Schema, Model, api/Contract + route, Slice, Select, use* hook; Logic where needed). Ops are `getAll` and `save`, plus `setStatus` on requests, `setClosed` on issues, and `assessRemove` and `remove` on all five (the delete graph is `src/app/equipment/deletion/equipmentDeletionRegistry.ts`, the dialog `inbox/_components/DeleteEntityDialog.tsx`). Slices are registered in `src/store/reducers/index.ts`. The `equipment` permission group (`src/permission/groups/equipment.ts`) has resources `equipmentClasses`, `parts`, `equipment`, `maintenanceRequests`, `maintenanceIssues`, all read/write/delete. The graph (`src/app/equipment/graph/`) is built by `_lib/buildEquipmentGraph.ts` (pure, three phases) with `_lib/workTree.ts` helpers, `classes/*Utils.ts` and `equipmentGraphSelect.ts`. The screens are `/maintenance/report` (tech) and `/maintenance/inbox` (Kevin), described in `04_screens.md`. `tsc --noEmit` is clean and `npx vitest run src/__tests__/equipment` passes (257 tests). The issue form's draft logic is `inbox/_lib/issueDraftLogic.ts`, its state `issueDrafts` in the inbox slice, and the shared kiosk sign-in UI `src/app/equipment/_components/KioskSignIn.tsx` (not named "Credentials": a permission rule blocks that name). The manage panel adds `src/app/maintenance/inbox/_lib/treeLogic.ts` (tree rows) and `_lib/manageEditLogic.ts` (edit and drop checks). The reports are `inbox/_lib/historyReports.ts` (pure), `_components/ReportsPane.tsx` and `_components/ReportDialog.tsx`. What a work line can hold is decided by the `PART_WORK_TYPES` table in `maintenanceIssue/maintenanceIssueConst.ts`, with `workFieldProblem`, `isWorkDone` and `issueCloseProblem` in `maintenanceIssueLogic.ts`. Temporary: `src/app/equipment/_sample/` (see `90_cleanupPhase.md`). Committed up to `694f253c`; the brands removal, the three lenses, part merge and these doc edits are not committed yet.

**Kiosk:** the shop PC is a logged-in kiosk user (`isKiosk`). On insert, `maintenanceRequest/maintenanceRequestAuthor.ts` requires the author's own userName/password (`verifyUserCredentials`, `src/app/auth/_lib/`, shared with `login`) and sets `reportedBySaId` to that user. Normal sessions need none.

**Decisions in force:**
- The request's note is insert-only: `techComment` and `reportedBySaId` never change, and a repeat save of the same key returns the stored request.
- Request status is stored on the request (`status`, `acknowledgedAt`, `closedAt`; missing reads as `submitted`) and moves only forward through the `setStatus` op, gated on `maintenanceIssues.write` (the shop's right; techs hold only `maintenanceRequests.write`). "In process" (acknowledged with 1+ issues) is inferred in `RequestUtils.status`, never saved. The request's `status` is the source of truth for whether it is closed; it never follows its issues. Closing a request is explicit, and the Close request button is disabled while any issue is open (a request with no issues can still be closed). Acknowledge is a button, not automatic on open.
- Every issue names exactly one of `equipmentKey` or `classKey`. Equipment's class is the issue's class, so `classKey` is never stored beside it. An issue has no part of its own: parts live only on work lines (`partWork`), where a line with no `workType` means "problem part, nothing done yet" and blocks closing. `Equipment` stays strict (`equipmentId` required).
- `equipmentId` is a whole number from 1 (so typed text can be read safely). Classes are flat; equipment and parts nest (`parentEquipmentKey`, `parentPartKey`).
- Things are created from a dialog, never straight from typed text. The text is only a starting guess, every part editable. Equipment and parts are both read by `>` (`04_screens.md`). **Tab never creates and never opens a dialog**; Enter does.
- `retired?: boolean` lives on equipment, parts and classes. A retired record is hidden from the pickers and the lists unless it is the current choice or "Show retired" is on, and duplicate checks still count it. Nothing is deleted.
- In the create form, **Add Row** adds another at the same level (class copied, number counted up) and **Add Child** nests it in the row above; text read from a picker starts as a chain (`04_screens.md`).
- The manage panel's equipment and part lists are collapsed trees (classes stay flat). Dragging reparents with the same rules as the editor (`equipmentDropProblem`, `partDropProblem`); the editor fields are the keyboard path.
- Closing an issue records who: `closedBySaId?` on the issue, with the closer's login typed in a dialog on a kiosk session (`resolveAuthorSaId`, shared with filing a request). `closedOn` and `closedBySaId` move only through the `setClosed` op; re-opening removes both (no closure history), also with a sign-in on a kiosk. `save` leaves them alone and refuses a closed issue.
- An issue form's edits are a draft in Redux (`issueDrafts`); a form with no draft shows the stored doc. Save is enabled only when the draft differs from the doc and `issueDraftProblem` is null. Close issue waits until the draft is clean, and says why in a popover while blocked.
- A closed issue collapses to a card with a green check: what it is about, one line per work line (type, part path, date, vendor and price; its part note beneath) and Notes only if there are any, plus Re-open.
- A work line's type is one of `fixed`, `serviced`, `replaced`, `vendorRepair`, and the `PART_WORK_TYPES` table says which of vendor and price it takes (a vendor repair requires both). The type is optional: a line with a part and no type means "this part is the problem, nothing done yet". It saves, but the issue cannot be closed until every line has a type (`issueCloseProblem`, enforced by `setClosed` as well as the button). An unfinished line counts toward its part's issues but is not work or cost in reports.
- Closing a request is signed the same way and records `closedBySaId` on the request (Acknowledge is not signed). A kiosk sign-in is good for one act: it is checked once and nothing is kept, so each close or re-open asks again.
- A work line may name no equipment. Its part gives the class, so class history needs no equipment record.
- Saves check that every key they name exists. The graph also skips keys that point at nothing, as a defensive measure only: equipment and parts are retired, not deleted.
- The hydrated line is `PartWorkEntry` (the stored line keeps the name `PartWork`). Classes stay plain `EquipmentClassDoc`. `equipment.x.partTree` is computed on demand.
- Delete is for errant entries, behind `DeleteEntityDialog` (strong warning, typed confirmation). Cascade for the tree (nested equipment, child parts, a class's parts, a request's issues), block for history (a work line that names a part, an issue or work line that names equipment, equipment of a class). Rules in `src/app/equipment/deletion/equipmentDeletionRegistry.ts`; each resource's `delete` capability (superusers only until the bundles) gates its `assessRemove` and `remove` ops. Retire is still the normal way.
- An optional property left out of a save is removed from storage.
- New capabilities are held by superusers only until the bundles exist (step 6).

**Not built:** merge for equipment (and classes, which are not planned), login throttling (none exists anywhere; open question 11), the bundles (and a `delete` capability for them).

**Awaiting the user:** the database rename above. Also the word "Serviced" for routine work (lubricating, cleaning, adjusting) is mine; say if another word reads better.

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
| `04_screens.md` | Before changing a screen, the target picker or the create dialog, and before trying 5c by hand |
| `05_EntityManagement.md` | Before changing `ManageEntitiesPanel`, its tabs or the `inboxWorkspace` state, and before building any edit, retire or merge of equipment, classes or parts (5d) |
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to clean up |
