# Equipment maintenance: open questions

Questions raised while planning, to answer at the piece that needs them. Each says what is known, what is not, and where it must be settled. When one is answered, move it to "Answered" with the date and the source.

> **Agents:** read this before building a piece in the plan. Figures marked **unverified** came from partial reads or third-party summaries: check them against the official source before relying on them, and record the date read.

## Open

| # | Question | Known so far | Settle in |
|---|---|---|---|
| 2 | How do duplicate Parts get cleaned up (typos from on-the-fly creation, "Swivle")? | Likely a rename and merge op that re-points issues and work lines. Not needed yet | When real usage shows the need |
| 3 | Do replacement items need to be purchasable products (purchasing, inventory)? | Not decided, not needed yet. `src/app/inventory/` already uses "equipments" for the LoadoutBase product tree, a different concept: avoid the name clash | When Kevin asks for purchasing or stock |
| 4 | Can a Part be shared across classes? | Starts per class | When Kevin finds duplicates across classes |
| 6 | Does the relational-delete engine handle a record that is its own child (parts, equipment)? | **Unverified.** Not demonstrated anywhere in the repo; the study graph nests across collections | Before any `remove` op |
| 8 | What do the hard-coded `maintenanceRequest` and `maintenanceExecution` bundles contain? | Resources exist (`maintenanceRequests`, `maintenanceIssues`, plus classes, parts, equipment). Kevin reads and writes all; techs need only `maintenanceRequests.write`. Written last, once every feature exists | Step 6, after the screens exist |
| 9 | Kevin editing or closing an issue on the kiosk: record who? | Edits record no author today, so no credentials are asked. Add `closedBySaId` to the issue plus credentials on close if wanted | Step 4, Kevin's close screen |
| 10 | Does the kiosk session stay signed in (15 min access, 7 day sliding refresh)? | Assumed yes; unverified on the real PC | Step 4 |
| 11 | Throttle or lock out repeated bad credentials? | Nothing throttles `login`; the kiosk path is a second guessing surface for the same passwords | Before the kiosk goes live |

## Answered

| # | Question | Answer | Date, source |
|---|---|---|---|
| A1 | Where is the line between Equipment and Part? | Equipment is anything with a serial number. Parts have none and may themselves have parts | 2026-12-16, user |
| A2 | Is `Equipment.parts` per instance or class-level? | Parts are a class-level library. What an equipment "has" is derived from the work recorded against it | 2026-12-16, user and agent |
| A3 | Where is resolution work stored? | Embedded in the issue as `partWork[]` | 2026-12-16, user |
| A4 | Should Equipment and Part be merged? | No. Kept split so unserialized things need no per-instance records | 2026-12-16, user and agent |
| A5 | Is the class-match check a save error? | No: a warning in the work-entry UI only | 2026-12-16, user |
| A6 | Folder layout? | `src/app/equipment/{equipmentClass,part,equipment,maintenanceRequest,maintenanceIssue}/` | 2026-12-16, user |
| A7 | Capability group and verbs? | New `equipment` group. User asked for read/write/delete; only read/write are registered because no op checks `delete` (no remove ops yet). Add `delete` with the first remove op | 2026-12-16, user and agent |
| A8 | Remove ops in the first pass? | Skipped. Question 6 (self-nesting delete) stays open | 2026-12-16, user |
| A9 | Do techs mention equipment and parts in the note? | No. Mentions can't resolve on day 0 and aren't reliable later, and they are hard to train. The tech writes a plain note; Kevin splits it into issues and maps equipment and parts | 2026-12-16, user |
| A10 | Does a request need a status beyond a closed date? | The closed date lives on the issue. Request status (new, open, closed) is derived from its issues | 2026-12-16, user and agent |
| A11 | Should issues share the request's permission resource? Are ids numeric? | Issues get their own `maintenanceIssues` resource. Ids are client-minted UUID strings | 2026-12-16, user |
| A12 | What is the fallback for equipment with no shop number or serial (push spreaders)? Should `equipmentId` be optional, or is a spreader a part? | Neither. Every issue names exactly one of `equipmentKey` or `classKey`; equipment's class wins, so `classKey` is never stored beside it. `Equipment` stays strict, no placeholder records. Class history derives from parts and issues of the class | 2026-12-16, user |
