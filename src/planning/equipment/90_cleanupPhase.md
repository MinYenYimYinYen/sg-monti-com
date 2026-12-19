# Equipment maintenance: cleanup phase

> **Agents:** add a line here whenever something is left behind. Act on this file only when the user says it is time to clean up.

## To do

- [ ] **Before the real-world test: one-time database change (needs the user; not run by an agent).** Old issue documents hold `shopComment` and `partKey`. Run once: `db.maintenanceissues.updateMany({}, { $rename: { shopComment: "issueComment" }, $unset: { partKey: "" } })`. Until then an old issue's Notes read as empty; the old `partKey` is simply ignored. Needed now that `returnSampleData` is `false`.
- [ ] Reword the "No IDs: use natural keys" rule in `AGENTS.md`. It was poorly written and is being misinterpreted. The intent: no bare `id` property; name it `thingId`. `Key` is allowed only where a real-world id and a storage key must be told apart (the equipment case: `equipmentId` vs `equipmentKey`). The same section in `src/lib/mongoose/mongo.readme.md` and the `data-module` skill may repeat the old wording: check them too.
- [ ] Move the raw `<textarea>` in `src/app/maintenance/report/_components/ReportProblemForm.tsx` to the shared `Textarea` (`src/style/components/textarea.tsx`, added in step 5a). Other screens (`claudeSession`, `anthropic`) also use raw textareas; leave those unless asked.
- [ ] **Sample data (temporary).** `src/app/equipment/_sample/` and the `returnSampleData` guards in the five `api/route.ts` files and `deletion/equipmentRemovalHandlers.ts`, plus `src/__tests__/equipment/sample/`. While the flag is true the routes read and write an in-memory sample set and never touch the database. The flag is now `false` (the reports are judged) and the code is kept for now. When it is no longer wanted, delete the folder, the guards and the test. Until then the sample test (`src/__tests__/equipment/sample/`) must keep passing. **Never deploy with the flag true.**
- [x] Check the real database once for equipment saved before `equipmentId` became a number (text ids such as "8" or "8A"); delete or convert by hand. `mongo-read` was not reachable when the type changed. Done 2026-12-17: old text ids made a drag-to-reparent save fail, and the user cleaned the data.
- [x] Model and serial numbers are no longer asked when equipment is created. Done: the manage panel's detail editor sets them.
