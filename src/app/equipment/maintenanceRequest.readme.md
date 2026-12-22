# Equipment maintenance (requests, issues, equipment, parts)

Read this first when you maintain anything in `src/app/equipment/` or the two screens built on it (`src/app/maintenance/report` and `src/app/maintenance/inbox`). For training Kevin, see `maintenanceRequestTraining.md` beside this file. This file is the one source of truth for how the feature works; if the code and this file disagree, fix whichever is wrong and tell the user.

## What it is

A tech files a plain note about a problem ("Truck 8 is leaking everywhere") and needs to know nothing about the data. Kevin (the shop) reads each note, splits it into **issues** (one per problem), names the equipment (or its class when the unit has no record), adds a **work line** for each part he worked on (what was done, when, vendor and price), and closes it. He creates classes, equipment and parts as he goes. The history answers "how often have I replaced this swivel in six months?" and "what have I done to Truck 8's hose reel this year?".

- Tech screen: `/maintenance/report`. Kevin's screen: `/maintenance/inbox`. Nav: **Equipment > Maintenance Request** and **Equipment > Maintenance** (`src/components/navBar/NavMenu.tsx`).
- There is no migration: this feature was built from scratch.

## Hard rules

Break one of these and something quiet goes wrong later.

- **A request's note is insert-only.** `techComment` and `reportedBySaId` never change; a repeat save of the same key returns the stored request. Only `status` moves, forward (`submitted` > `acknowledged` > `closed`) plus **re-open** (closed back to `acknowledged`, which removes `closedAt` and `closedBySaId`, like re-opening an issue), through the `setStatus` op, gated on `maintenanceIssues.write` (the shop's right; techs hold only `maintenanceRequests.write`). Closing and re-opening are signed on a kiosk; acknowledging is not.
- **"In process" is never stored.** It is inferred (acknowledged with 1+ issues) in `RequestUtils.status` (`graph/classes/`). The request's stored `status` is the only truth for "closed"; it never follows its issues, so adding an issue to, or re-opening an issue of, a closed request leaves it closed until Kevin re-opens the request. The Close request button waits for every issue to be closed.
- **An issue names exactly one of `equipmentKey` or `classKey`.** Equipment wins: its class is the issue's class, so `classKey` is never stored beside it. There is no "equipment with no number" record: unnumbered things (push spreaders) are issues against a class.
- **Parts live only on work lines** (`partWork[]`). An issue has no part of its own. A line with no `workType` means "this part is the problem, nothing done yet": it saves, counts toward the part's issues, is not work or cost in reports, and **blocks closing** (`issueCloseProblem`, enforced by the `setClosed` op as well as the button).
- **`closedOn` and `closedBySaId` move only through `setClosed`.** `save` leaves them alone and refuses a closed issue. Re-opening removes both (no closure history).
- **`equipmentId` is the shop's number, a whole number from 1, per class** ("Truck 8", "Spray Rig 8"). The server checks no uniqueness (open question 12), so the pickers are what prevent duplicates. **Never put a unique index on `equipmentId` alone**: a stale one (`equipmentId_1`) once made Truck 9 and Spray Rig 9 collide with an E11000. Mongoose creates indexes but never drops them; drop leftovers by hand in every database.
- **Things are created from a dialog, never straight from typed text.** The text is only a first guess and every part is editable. **Tab never creates and never opens the dialog**; Enter does.
- **Equipment and parts are both typed with `>`** (`Truck 8 > Spray Rig`, `Pump > Diaphragm`): each name is one level, nested in the one before, so a whole chain is made in one go. A class or part name cannot contain `>`. This shortcut is currently **switched off** by the const `easyAddEntities = false` in `targetPickerLogic.ts`, because it confused people; the code is kept. Off, `>` is silently read as a space when the create dialog guesses (`creationText`), and Enter on a `>` path no longer opens the dialog; part path *search* still honours `>`. It may become a user preference later.
- **Retire, do not delete.** `retired?` lives on equipment, parts and classes: hidden from pickers and lists unless it is the current choice or "Show retired" is on, and duplicate checks still count retired records. Delete is only for errant entries.
- **An optional property left out of a save is removed from storage.** Every edit sends the whole record.
- **Saves check that every key they name exists.** The graph also skips keys that point at nothing (defensive only).
- **A kiosk sign-in covers one act.** It is checked once and nothing is kept, so every close or re-open asks again. Credentials are never stored or logged.
- **Stored types stay minimal; keys are client-minted UUIDs; saves are upserts on the key, identical content is ignored.** A bare `id` or `key` property is never used (`thingId`; `Key` only where a real-world id and a storage key differ: `equipmentId` vs `equipmentKey`).

## Where things are

| What | Where |
|---|---|
| Five data modules | `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/`. Each has Types, Const, Schema (zod, the route trusts nothing), Model, `api/` Contract + `route.ts`, Slice, Select, a `use*` hook, and Logic where needed. Ops are `getAll` and `save`, plus `setStatus` (requests), `setClosed` (issues), `merge` (classes, equipment, parts; parts also has `assessMerge`), and `assessRemove`/`remove` on all five |
| Hydrated graph | `src/app/equipment/graph/`: `_lib/buildEquipmentGraph.ts` (pure, three phases), `_lib/workTree.ts`, `classes/*Utils.ts` (the `x` classes, e.g. `EquipmentUtils.pathLabel`, `RequestUtils.status`), `equipmentGraphSelect.ts`, `graphTypes.ts`. A leaf: derived from the five modules, imported by none |
| Deletion | `src/app/equipment/deletion/` (`equipmentDeletionRegistry.ts` has the rules; the dialog is `maintenance/inbox/_components/DeleteEntityDialog.tsx`). Read `src/lib/relationalDelete/relationalDelete.readme.md` before changing a `remove` op |
| Merge | Each kind has pure shared rules (`part/partMergeLogic.ts`, `equipment/equipmentMergeLogic.ts`, `equipmentClass/equipmentClassMergeLogic.ts`, with `_lib/mergeCheck.ts` for the shared types), server work (`*MergeQueries.ts`, the `merge` op in each `api/route.ts`) and a button on its detail pane (`inbox/_components/MergePartButton.tsx`, `MergeEquipmentButton.tsx`, `MergeClassButton.tsx`; the last two share `MergeEntityDialog.tsx`) |
| Kiosk author sign-in | `maintenanceRequest/maintenanceRequestAuthor.ts` (`resolveAuthorSaId`, also used to sign a close), UI `equipment/_components/KioskSignIn.tsx` (not named "Credentials": a permission rule blocks that file name) |
| Tech screen | `src/app/maintenance/report/` (`ReportProblemForm`), hook `maintenanceRequest/useSubmitMaintenanceRequest.ts` (write-only: techs have no `read`) |
| Kevin's screen | `src/app/maintenance/inbox/`: `_components/InboxWorkspace.tsx` (requests, status, issues), `IssueForm.tsx`, `TargetPicker.tsx`, `CreateDialog.tsx`, `ManageEntitiesPanel.tsx` and its tabs/details/trees, `ReportsPane.tsx`/`ReportDialog.tsx`; `_lib/` pure logic (`issueDraftLogic`, `targetPickerLogic`, `inboxLogic`, `treeLogic`, `manageEditLogic`, `historyReports`); state `inboxWorkspaceSlice.ts` + `inboxWorkspaceSelect.ts` + `inboxWorkspaceThunks.ts`; creation `useCreateOnTheFly.ts`; loading `useInboxDeps.ts` |
| Shared UI | `src/style/components/combobox.tsx` (the trigger is the text box), `filterOptions.ts`, `focusAdjacent.ts`, `popover.tsx`, `tabs.tsx` |
| Permissions | group `src/permission/groups/equipment.ts`; built-in bundles `src/app/permission/capabilityBundle/api/hardCodedBundles.ts`; page gates in each `page.tsx` |
| Tests | `src/__tests__/equipment/{equipment,equipmentClass,graph,inbox,maintenanceIssue,maintenanceRequest,part}/`, `src/__tests__/permission/hardCodedBundles.test.ts`. `inbox/historyFixture.ts` is the hand-built data set the report tests run on (it is a test fixture, no route serves it) |

## Data model

| Module | Key | Fields worth knowing |
|---|---|---|
| `equipmentClass` | `classKey` | `label`, `retired?`. Flat. Data, not a code union, so a class can be added without a release |
| `part` | `partKey` | `classKey`, `parentPartKey?` (parts nest, same class only), `name`, `retired?`. A class-level library node (hose reel > swivel), no identity of its own. Starts empty; Kevin makes nodes as he works |
| `equipment` | `equipmentKey` | `classKey` (never changes), `equipmentId`, `modelNumber?`, `serialNumber?`, `parentEquipmentKey?` (what carries it), `retired?`. Label is `{class} {equipmentId}`; `x.pathLabel` is `Truck 8 > Spray Rig 8` |
| `maintenanceRequest` | `requestId` | `techComment`, `reportedBySaId` (authored history, kept when a user is deleted), `status?`, `acknowledgedAt?`, `closedAt?`, `closedBySaId?` |
| `maintenanceIssue` | `issueId` | `requestId`, one of `equipmentKey`/`classKey`, `issueComment` (Kevin's Notes), `closedOn?`, `closedBySaId?`, `partWork[]` |

**A work line (`PartWork`)** is embedded in its issue and stored once: `partKey` (the leaf, never the path, so re-parenting parts never rewrites history), `equipmentKey?` (a line may name no equipment: the part gives the class), `workType?`, `vendor?`, `price?`, `performedOn` (`yyyy-MM-dd`), `partWorkComment?` (Part Notes). What a type takes is the `PART_WORK_TYPES` table in `maintenanceIssue/maintenanceIssueConst.ts`:

| Type | Vendor | Price |
|---|---|---|
| `fixed` | no | no |
| `serviced` (routine: lubricate, clean, adjust; the word is ours) | no | no |
| `replaced` | optional | optional |
| `vendorRepair` | required | required |

The rules are `workFieldProblem`, `isWorkDone`, `issueCloseProblem` in `maintenanceIssueLogic.ts`. A work line whose part class differs from its equipment's class is a UI warning only (`PartWorkEntryUtils.isClassMismatch`), never a save error.

**The graph** (`Equipment`, `Part`, `PartWorkEntry`, `MaintenanceIssue`, `MaintenanceRequest`) joins the five with back-references (`equipment.parent`/`equipments`, `part.parent`/`children`, `issues`, `work`) and `x` utility classes answering questions on demand (`part.x.workSince(date)`, `workIncludingChildren()`). Not loaded means empty, never null checks. It rebuilds when an input changes, which is fine at hundreds of equipment and thousands of requests. Class history for unnumbered equipment comes from `workByClass` and `issuesByClass` in the selector.

## How the screens work

**Tech (`/maintenance/report`).** One note box and Send. On a kiosk session (`authSelect.isKiosk`) a user name and password also appear: the shop PC is a logged-in kiosk user, and the author is whoever types their own login (`maintenanceRequestAuthor.ts` verifies it with `verifyUserCredentials`, creates no session, rejects kiosk or `mustChangePassword` users, and requires `maintenanceRequests.write`). The client flag only shapes the UI; the server decides from the user document. The request key is minted once per note, so sending twice files nothing new.

**Inbox (`/maintenance/inbox`).** Three columns: requests with a status filter (New, Acknowledged, In Process, All Open (default), Closed) and badges; the selected note with its issues; the manage panel (below). Acknowledge and Close request sit on the note (both need `maintenanceIssues.write`); Close request is disabled while any issue is open and turns solid once every issue is closed (closing is never automatic). A closed request shows Re-open request instead. On a kiosk, closing and re-opening ask for the person's login. Each row and the note show who filed it, by name: the inbox loads the user list (`useUsers`, so Kevin's bundle holds `users.read`), and a user who has since been deleted shows as "User {saId}". Filters: New = submitted, Acknowledged = acknowledged with no issues, In Process = acknowledged with issues, All Open = those three (`requestsByFilter` in `_lib/inboxLogic.ts`).

**Issue form (`IssueForm.tsx`).** Target picker, then **Work done** lines (Add Part), then Notes. Edits are a **draft in Redux** (`issueDrafts`, logic in `_lib/issueDraftLogic.ts`); a form with no draft shows the stored issue. Save is enabled only when the draft differs and `issueDraftProblem` is null. **Close issue** acts on the stored issue, so it waits for a clean draft. While blocked it shows a red triangle and a popover listing why (`closeBlockers`: unsaved changes; each line with no type). A closed issue collapses to its target, a line per piece of work (`workLineSummary`) and Notes if any, with Re-open (and a sign-in on a kiosk).

**Target picker (`TargetPicker.tsx`).** The trigger is the text box: it shows the chosen item, selects it on focus and on open, and typing replaces it and opens the list (also click, Down, Enter). Two columns, Equipment and Equipment Classes. Equipment rows are searched and shown as paths (`EquipmentUtils.pathLabel`), `>` counts as a space, so `Truck 8 > Spr`, `spr` and `spr truck` all find Spray Rig 8 under Truck 8 (`splitColumns`). Enter picks; the add row (Down past the last row, or the only row when nothing matches) opens `CreateDialog`. `parseEquipmentText` reads text split on `>`: a segment is a class name and an optional number (its last word, digits only); a missing number takes the previous segment's; one segment with no number is a class name. (This chain reading applies only while `easyAddEntities` is true; off, `creationText` turns `>` into a space first, so the text is one class name.) The dialog shows every row (class, number), lists new vs "Already exists, will be used", and offers Add Row (same level) and Add Child (carried by the row above). A class that does not exist is made on Save just before the equipment that needs it. Parts use the same `>` syntax in the shared `Combobox` (`filterPartPaths`; Enter with a `>` opens the dialog if any name on the path is missing; with `easyAddEntities` off that Enter shortcut is disabled, though the Add row still works and the typed text becomes one part name).

**Manage panel (`ManageEntitiesPanel.tsx`).** Top half: tabs Equipment Classes, Equipment, Parts over a list (trees for equipment and parts, classes flat), a filter box, "Show retired", usage hints, drag to reparent (`equipmentDropProblem`, `partDropProblem` in `manageEditLogic.ts`, the same rules as the editor). Bottom half: Edit Details (a whole-record Save with the reason shown when refused: duplicate number or name, loops, wrong class; parent lists leave out the record and everything under it), Reports, Add New (the same create form as the dialog, inline; what it makes becomes the selection). Trees start collapsed; a pick in an issue, a create or a drop opens the way down to the row and scrolls to it; a filter keeps matches with their ancestors; retired rows hide unless "Show retired" is on, the row is selected, or something shown is nested in it. Each row has a usage hint ("3 issues, 1 work line", rolled up while collapsed) that also exposes duplicates. Keys: Up/Down move and select, Right opens, Left closes or goes to the parent. Dragging is native HTML5; a refused drop gives only the not-allowed cursor. State is `inboxWorkspaceSlice` (`last*Key` is what Kevin chose for an issue, `selected*Key` is what the panel shows; a pick sets both and switches the tab, selecting inside the panel moves only the selection; the merge thunks carry both, and any unsaved draft, over to the survivor).

**Reports** (`_lib/historyReports.ts`, pure and tested): per selected class, equipment or part, over 30 days, 6 months, this year or all time: over time, by equipment, by part (rolled up the part tree), by work type, by vendor, days between repeats, and raw lines. An issue counts on the day its request was filed; a work line on `performedOn`; unfinished lines are not work or cost. Rows lead to the record in the panel; Back returns. The window (default 6 months) and the "include nested equipment / sub-parts" switch live in the dialog. By part rolls each row up over its sub-parts, counting an issue once per row. Cost is the sum of prices, shown as "n of m priced" where a type that takes a price has none. By vendor totals cover only lines with a vendor. Days between repeats counts `fixed`, `replaced` and `vendorRepair` (not `serviced`, since routine work is meant to recur) of the same part on the same unit, so a first time shows no row; "All time" gives the truest gaps.

## Permissions

One group, `equipment`, resources `equipmentClasses`, `parts`, `equipment`, `maintenanceRequests`, `maintenanceIssues`, each `read`/`write`/`delete`.

| Who | Holds |
|---|---|
| Tech (bundle `maintenanceRequest`, "Maintenance Reporter") | `maintenanceRequests.write` only |
| Kevin (bundle `maintenanceExecution`, "Maintenance") | read, write and delete on all five resources, plus `users.read` (to name who filed each request; it also lets him see emails) |
| Superusers | everything, including every `delete` |

`delete` gates `assessRemove`, `remove` and every merge (`parts.delete`, `equipment.delete`, `equipmentClasses.delete`); Kevin's bundle holds it on all five resources, so he can delete and merge. The tech bundle does not. The inbox page nests six `GatedPanel`s (read on all five resources and `users.read`); saving is checked by the forms. To change a bundle, edit `hardCodedBundles.ts` (built-in bundles cannot be edited on the Bundles screen; keys are reserved) and its test. Assign bundles in Users and Bundles (`/permission/users`).

## Deletion and merge

Rule: **cascade for the tree, block for history** (`equipmentDeletionRegistry.ts`). Equipment deleted: nested equipment cascades; an issue or work line on it blocks. Part: child parts cascade; a work line blocks. Class: its parts cascade; equipment of the class or an issue naming it blocks. Request: its issues cascade. Issue: nothing cascades or blocks. A user: requests are kept. **A module is not finished until its delete rules are in the registry.**

**Merge** keeps one record (the survivor, which keeps its own name, number and details), re-points what named the other, then removes the other through `remove`. Not undoable, and not a transaction: a failure part-way leaves the old record with nothing pointing at it, and running the merge again finishes it. The survivor picker lists only active records. Everything is already in the store, so the verdict, the clash list and the "what will move" sentence come from selectors, not a server round trip (the part dialog still asks `assessMerge`); the server runs the same pure check on the database and stays the authority. A merge-away leaves Kevin's place and any unsaved draft pointing at the survivor.
- **Parts** (same class): move `partWork[].partKey` and child parts. Blocked by a moving sub-part that meets a same-named one under the survivor, or merging into one's own sub-part.
- **Equipment** (same class): move `equipmentKey` on issues and work lines, and carried equipment. Blocked by merging into something it carries, or a carried piece that meets one of the same class and number under the survivor.
- **Classes**: move equipment, parts and class-only issues (`classKey`) into the survivor. Blocked while the two share a shop number or a top-level part name (parts can only merge within one class, so Kevin renames or deletes one of each pair first). The dialog lists the clashes. Parts of the same name under different parents are left alone; sub-parts move with their parent.
If the store ever stops holding every record, these checks need server ops (an `assessMerge` like the part one), and the screens must keep the store in sync with the database.

## Changing it safely

Checks: `npx tsc --noEmit` and `npx vitest run src/__tests__/equipment` (plus `src/__tests__/permission` for bundles). The pure logic files each have a test file in `src/__tests__/equipment/inbox/`.

- **Add a work type:** the key list and `PART_WORK_TYPES` in `maintenanceIssueConst.ts` (label, vendor, price). The form buttons, validation and reports read the table; check `historyReports.ts` for any type-specific rule (repeats count `fixed`, `replaced`, `vendorRepair`, not `serviced`).
- **Add a field to a module:** Types, zod schema, Model, the route's `save` (remember omitted optionals are `$unset`), `is-same-content` logic, the draft logic if it is on an issue, and the editor. Keep it optional so old documents still load.
- **Change the picker syntax:** `parseEquipmentText`, `splitColumns` and `chainProblem` in `targetPickerLogic.ts`, the dialog notes in `CreateDialog.tsx`, tests in `targetPickerLogic.test.ts`. To turn the `>` shortcut back on, set `easyAddEntities` to `true` there (it is read by `creationText`, `CreateDialog.tsx` and `IssueForm.tsx`'s `createOnEnter`).
- **Change what a bundle holds:** `hardCodedBundles.ts` and `hardCodedBundles.test.ts`.
- **Add a resource or module:** use the `data-module` and `permission` skills, then add its delete rules to the registry.
- **Gotchas:** Mongoose never drops indexes (see Hard rules). A file named `*Credentials*` is blocked by a permission rule. `AGENTS.md` skills (`data-module`, `api-route`, `permission`, `write-tests`) apply as usual.

## Operations

- **Stale index:** if saving equipment ever fails with E11000 on `equipmentId_1`, run `db.equipment.dropIndex("equipmentId_1")` in that database. Check every database the app uses.
- **Old issue fields:** issues saved before 2026-12-18 held `shopComment` and `partKey`. The rename to `issueComment` (and dropping `partKey`) has been run on the production database; any other database needs `db.maintenanceissues.updateMany({}, { $rename: { shopComment: "issueComment" }, $unset: { partKey: "" } })` once, or old Notes read as empty.
- **Kiosk:** the shop PC is a logged-in kiosk user (`isKiosk`) holding `maintenanceRequests.write` (give it the `maintenanceRequest` bundle). Turn off password saving in the kiosk browser's profile. How long the kiosk session lasts is the normal auth lifetime (15 minute access token, 7 day sliding refresh); the kiosk is not specially kept signed in.
- **Login throttling:** the kiosk sign-in and `login` share one throttle, described in `src/app/auth/auth.readme.md`.

## Known gaps

Behaviors that are the way they are, not work waiting to be done.

- **No server-side uniqueness** for class label, or class + number. The pickers and editors refuse duplicates, but two browsers, or a typo one letter off, can still create them. Merge is the clean-up.
- **No two-step undo** for merge or delete; both are permanent.
- **Merge needs the store to hold every record.** If that ever changes, see Deletion and merge.
- **The picker's Classes column ignores `>`**, and there is no tree browse inside the picker (a typed path search was chosen as faster for people who know the unit).
- **The `>` create shortcut is off** (`easyAddEntities = false`). A per-user preference is possible later, not planned.
- **A refused drop** in the manage panel shows only the not-allowed cursor, no reason.
- **Native drag on a button inside a draggable row** is untested in Firefox.
- **A closed request stays closed** when an issue is added to it or re-opened, until someone re-opens the request.
- **Acknowledging records no author**, only the time.

## History

- 2026-12-16 to 17: data requirements settled, five data modules, graph, tech screen (kiosk sign-in).
- 2026-12-17 to 19: inbox, issue form, status, create on the fly, manage panel, history reports. `equipmentId` became a whole number; the part moved from the issue onto its work lines; brands on parts were dropped.
- 2026-12-19: part merge, three more report lenses.
- 2026-12-22: Kevin's bundle gained `delete` on all five resources (delete and merge); the `>` create shortcut was switched off with `easyAddEntities = false`, code kept.
- 2026-12-21 (later): the temporary sample data and its flag were removed (the report fixture lives on in the tests), merge now covers equipment and classes as well as parts, a closed request can be re-opened, requesters are shown by name, login throttling was added.
- 2026-12-21: equipment typed with `>` (was "a number ends an item"), the trigger became the text box in `TargetPicker` and `Combobox`, equipment found by path, closed issues show their work, Close issue explains what blocks it, nav section and bundles added, stale `equipmentId_1` index dropped.
