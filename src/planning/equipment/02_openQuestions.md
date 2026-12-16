# Equipment maintenance: open questions

Questions raised while planning, to answer at the piece that needs them. Each says what is known, what is not, and where it must be settled. When one is answered, move it to "Answered" with the date and the source.

> **Agents:** read this before building a piece in the plan. Figures marked **unverified** came from partial reads or third-party summaries: check them against the official source before relying on them, and record the date read.

## Open

| # | Question | Known so far | Settle in |
|---|---|---|---|
| 1 | Can a mention name a class with no instance (`@PushSpreader`)? | Lean: instances and parts only. Not decided | Step 4, tech request entry |
| 2 | How do duplicate Parts get cleaned up (typos from on-the-fly creation, "Swivle")? | Likely a rename and merge op that re-points requests and work lines. Not needed yet | After step 2, when real usage shows the need |
| 3 | Do replacement items need to be purchasable products (purchasing, inventory)? | Not decided, not needed yet. `src/app/inventory/` already uses "equipments" for the LoadoutBase product tree, a different concept: avoid the name clash | When Kevin asks for purchasing or stock |
| 4 | Can a Part be shared across classes? | Starts per class | When Kevin finds duplicates across classes |
| 5 | Does a request need a status beyond `closedOn?`? | Not decided | Step 4, Kevin's table |
| 6 | Does the relational-delete engine handle a record that is its own child (parts, equipment)? | **Unverified.** Not demonstrated anywhere in the repo; the study graph nests across collections | Step 2, before any `remove` op |
| 7 | Where does the mention implementation live, and what does it need to resolve a dot path to keys? | Dot-notation mentions with tip-tap exist in this project (the user said not to look yet) | Step 4 |
| 8 | Which capability group and verbs, and which user bundles? | Not decided | Step 2, with the `permission` skill |
| 9 | Folder layout under `src/app/` (a root `equipment/` folder with children, as proposed in `01_dataRequirements.md`)? | Proposal only | Start of step 2 |

## Answered

| # | Question | Answer | Date, source |
|---|---|---|---|
| A1 | Where is the line between Equipment and Part? | Equipment is anything with a serial number. Parts have none and may themselves have parts | 2026-12-16, user |
| A2 | Is `Equipment.parts` per instance or class-level? | Parts are a class-level library. What an equipment "has" is derived from the work recorded against it | 2026-12-16, user and agent |
| A3 | Where is resolution work stored? | Embedded in the request as `partWork[]` | 2026-12-16, user |
| A4 | Should Equipment and Part be merged? | No. Kept split so unserialized things need no per-instance records | 2026-12-16, user and agent |
| A5 | Is the class-match check a save error? | No: a warning in the work-entry UI only | 2026-12-16, user |
