# Equipment maintenance: cleanup phase

> **Agents:** add a line here whenever something is left behind. Act on this file only when the user says it is time to clean up.

## To do

- [ ] Reword the "No IDs: use natural keys" rule in `AGENTS.md`. It was poorly written and is being misinterpreted. The intent: no bare `id` property; name it `thingId`. `Key` is allowed only where a real-world id and a storage key must be told apart (the equipment case: `equipmentId` vs `equipmentKey`). The same section in `src/lib/mongoose/mongo.readme.md` and the `data-module` skill may repeat the old wording: check them too.
- [ ] Move the raw `<textarea>` in `src/app/maintenance/report/_components/ReportProblemForm.tsx` to the shared `Textarea` (`src/style/components/textarea.tsx`, added in step 5a). Other screens (`claudeSession`, `anthropic`) also use raw textareas; leave those unless asked.
- [ ] Check the real database once for equipment saved before `equipmentId` became a number (text ids such as "8" or "8A"); delete or convert by hand. `mongo-read` was not reachable when the type changed.
- [ ] Model and serial numbers are no longer asked when equipment is created, so nothing sets them until 5d (editing). Not cleanup, a reminder for 5d.
