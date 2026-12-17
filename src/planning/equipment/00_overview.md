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
- [ ] 4. Tech entry screen (NavMenu entry, page, textarea, kiosk credentials). Detail when reached
- [ ] 5. Kevin's screens: inbox of new requests, add/split issues, close screen, and inline create/extend of class, part and equipment trees. The main risk is how fast tree maintenance is; detail when reached
- [ ] 6. Hard-code the `maintenanceRequest` and `maintenanceExecution` bundles (last, once every feature exists)

## Where we left off

**Do first:** step 4 (tech entry). Detail it when reached.

**What exists:** the five data modules under `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/` (each: Types, Const, Schema, Model, api/Contract + route, Slice, Select, use* hook; Logic where needed). Ops are `getAll` and `save` only. Slices are registered in `src/store/reducers/index.ts`. The `equipment` permission group (`src/permission/groups/equipment.ts`) has resources `equipmentClasses`, `parts`, `equipment`, `maintenanceRequests`, `maintenanceIssues`, all read/write. The graph (`src/app/equipment/graph/`) is built by `_lib/buildEquipmentGraph.ts` (pure, three phases) with `_lib/workTree.ts` helpers, `classes/*Utils.ts` and `equipmentGraphSelect.ts`. `tsc --noEmit` is clean and `npx vitest run src/__tests__/equipment` passes (graph and issue schema). No UI has been tried by hand.

**Kiosk:** the shop PC is a logged-in kiosk user (`isKiosk`). On insert, `maintenanceRequest/maintenanceRequestAuthor.ts` requires the author's own userName/password (`verifyUserCredentials`, `src/app/auth/_lib/`, shared with `login`) and sets `reportedBySaId` to that user. Normal sessions need none.

**Decisions in force:**
- A request is insert-only: `techComment` and `reportedBySaId` never change, and a repeat save of the same key returns the stored request.
- Every issue names exactly one of `equipmentKey` or `classKey`. Equipment's class is the issue's class, so `classKey` is never stored beside it. `partKey` is optional and plays no part in class resolution. `Equipment` stays strict (`equipmentId` required).
- A work line may name no equipment. Its part gives the class, so class history needs no equipment record.
- Saves check that every key they name exists. The graph also skips keys that point at nothing, as a defensive measure only: equipment and parts are retired, not deleted.
- The hydrated line is `PartWorkEntry` (the stored line keeps the name `PartWork`). Classes stay plain `EquipmentClassDoc`. `equipment.x.partTree` is computed on demand.
- No `remove` ops, so no `delete` verb and no relational-delete registry yet (add both together).
- An optional property left out of a save is removed from storage.
- New capabilities are held by superusers only until the bundles exist (step 6).

**Not built:** the entry and shop screens, the NavMenu entry, login throttling (none exists anywhere; open question 11), the bundles, remove ops.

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
| `90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to clean up |
