# Equipment maintenance: open questions

Questions raised while planning, to answer at the piece that needs them. Each says what is known, what is not, and where it must be settled. When one is answered, move it to "Answered" with the date and the source.

> **Agents:** read this before building a piece in the plan. Figures marked **unverified** came from partial reads or third-party summaries: check them against the official source before relying on them, and record the date read.

## Open

| # | Question | Known so far | Settle in |
|---|---|---|---|
| 2 | How do duplicate Parts get cleaned up (typos from on-the-fly creation, "Swivle")? | Rename and retire now exist in the manage panel's editor (`05_EntityManagement.md`), which covers most typos. Likely a merge op that re-points issues and work lines (idea 6 in `05_EntityManagement.md`, where the merge design for parts is recorded: gated on `parts.delete`, survivor keeps its name, no typed confirmation). Built 2026-12-19 for parts, not yet tried by hand; close this when it has been | When real usage shows the need |
| 3 | Do replacement items need to be purchasable products (purchasing, inventory)? | Not decided, not needed yet. `src/app/inventory/` already uses "equipments" for the LoadoutBase product tree, a different concept: avoid the name clash | When Kevin asks for purchasing or stock |
| 4 | Can a Part be shared across classes? | Starts per class | When Kevin finds duplicates across classes |
| 6 | Does the relational-delete engine handle a record that is its own child (parts, equipment)? | Yes, by reading the engine (the `planned` map ends cycles) and now by test: `src/__tests__/lib/relationalDelete/relationalDelete.selfNesting.test.ts` | Answered 2026-12-18 |
| 8 | What do the hard-coded `maintenanceRequest` and `maintenanceExecution` bundles contain? | Resources exist (`maintenanceRequests`, `maintenanceIssues`, plus classes, parts, equipment). Kevin reads and writes all; techs need only `maintenanceRequests.write`. Written last, once every feature exists | Step 6, after the screens exist |
| 9a | Does editing an issue (not closing it) also ask for credentials on the kiosk? | No: edits record no author. Closing and re-opening do (A13, built) | Answered 2026-12-18 |
| 10 | Does the kiosk session stay signed in (15 min access, 7 day sliding refresh)? | Assumed yes; unverified on the real PC (step 4 was tried in the browser only) | Before the kiosk goes live |
| 11 | Throttle or lock out repeated bad credentials? | Nothing throttles `login`; the kiosk path is a second guessing surface for the same passwords | Before the kiosk goes live |
| 12 | Should the server refuse duplicate class labels and duplicate class + `equipmentId`? | The server checks no uniqueness; only the pickers withhold a create row for an exact duplicate (case-insensitive). Two browsers, or a typo that differs by one letter, still make duplicates | When duplicates show up in real use (with 5d and question 2) |
| 13 | Where do requester names in the inbox come from? | `authSelect.users` is empty unless users were loaded elsewhere, so the list shows "User {saId}". Kevin may lack `users.read` | When it bothers Kevin |
| 14 | Can a wrongly split issue be removed? | Yes: the issue form has Delete issue... (typed confirmation; nothing blocks or cascades) | Answered 2026-12-18 |
| 15 | Do class names that contain a number ("Toro 2000") need a rule? | Resolved 2026-12-21: equipment text is split on `>` and only the last word of a segment is the number, so `Toro 2000 4` is class "Toro 2000", number 4. A class name cannot contain `>` | Done |
| 17 | Can a closed request be reopened? | No: `setStatus` refuses leaving closed. Kevin may want it after closing by mistake | When Kevin asks |
| 18 | Should saving the first issue on a submitted request acknowledge it? | No: Acknowledge is a button only | When using 5e by hand |
| 19 | Should Acknowledge record who (`acknowledgedBySaId`, credentials on a kiosk)? Closing a request now does: `closedBySaId`, kiosk sign-in (decided 2026-12-18) | Acknowledge is not signed; only its time is recorded | If acknowledging ever needs an author |
| 16 | Does Enter in the part picker feel right? | With a `>` in the text Enter creates what is missing (or picks the exact part); without it Enter picks the highlighted row. The picker has been used in the browser with no complaint; reopening it now starts with the chosen path typed and selected | Close it if the real-world test finds nothing |

## Answered

| # | Question | Answer | Date, source |
|---|---|---|---|
| A1 | Where is the line between Equipment and Part? | Equipment is anything with a serial number. Parts have none and may themselves have parts | 2026-12-16, user |
| A2 | Is `Equipment.parts` per instance or class-level? | Parts are a class-level library. What an equipment "has" is derived from the work recorded against it | 2026-12-16, user and agent |
| A3 | Where is resolution work stored? | Embedded in the issue as `partWork[]` | 2026-12-16, user |
| A4 | Should Equipment and Part be merged? | No. Kept split so unserialized things need no per-instance records | 2026-12-16, user and agent |
| A5 | Is the class-match check a save error? | No: a warning in the work-entry UI only | 2026-12-16, user |
| A6 | Folder layout? | `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/` | 2026-12-16, user |
| A7 | Capability group and verbs? | New `equipment` group. User asked for read/write/delete; `delete` is now registered on all five resources, gating `assessRemove` and `remove` (2026-12-18) | 2026-12-16, user and agent |
| A8 | Remove ops in the first pass? | Skipped at first; built 2026-12-18 with the equipment delete graph | 2026-12-16, user |
| A9 | Do techs mention equipment and parts in the note? | No. Mentions can't resolve on day 0 and aren't reliable later, and they are hard to train. The tech writes a plain note; Kevin splits it into issues and maps equipment and parts | 2026-12-16, user |
| A10 | Does a request need a status beyond a closed date? | Superseded: request status is stored on the request (`status`, `acknowledgedAt`, `closedAt`, `closedBySaId`) and is the source of truth; issues keep their own `closedOn`, and the Close request button only waits for them | 2026-12-18, user |
| A11 | Should issues share the request's permission resource? Are ids numeric? | Issues get their own `maintenanceIssues` resource. Ids are client-minted UUID strings | 2026-12-16, user |
| A14 | Is a request's status derived or stored? | Stored on the request: submitted, acknowledged, closed. "In process" is inferred (acknowledged with issues), never saved. Closing is explicit. Replaces A10's derived status | 2026-12-17, user |
| A13 | Closing an issue: record who? | Yes. Add `closedBySaId?` to the issue; on a kiosk session the closer's credentials are required, as when filing a request | 2026-12-17, user |
| A12 | What is the fallback for equipment with no shop number or serial (push spreaders)? Should `equipmentId` be optional, or is a spreader a part? | Neither. Every issue names exactly one of `equipmentKey` or `classKey`; equipment's class wins, so `classKey` is never stored beside it. `Equipment` stays strict, no placeholder records. Class history derives from parts and issues of the class | 2026-12-16, user |
| A15 | Is the part recorded on the issue (what is broken) or on the work line (what was worked on)? | On the work line only. The issue-level `partKey` was removed: it was written twice and could drift from the line | 2026-12-18, user |
| A16 | Which work types, and what does each take? | `fixed`, `serviced` (routine: lubricate, clean, adjust), `replaced`, `vendorRepair`, with the `PART_WORK_TYPES` table deciding vendor and price (a vendor repair requires both). The type is optional so a diagnosed part can be named before the work is done; closing an issue needs every line typed | 2026-12-18, user |
| A17 | What are the comment fields? | `shopComment` became `issueComment`, labelled Notes; each work line also has `partWorkComment`, labelled Part Notes | 2026-12-18, user |
