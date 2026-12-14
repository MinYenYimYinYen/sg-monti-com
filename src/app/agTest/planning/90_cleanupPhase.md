# Cleanup phase

The checklist for removing the old code once agTest replaces it. Add a line here **whenever we leave something old behind** while building, so nothing is forgotten.

> **Agents:** do not start this until the user says agTest is ready. Until then, only add lines.

## Manual todos (the user does these)

Started 2026-12-11. The code removal and doc touch-ups are done (the `study` folder, `ignoreThis/` and `groups/study.ts` deleted; reducers, `deleteUserReferences` and `groups/index.ts` updated; `tsc` shows no error from the deletion, only stale `.next/dev/types` that `next dev` regenerates). What is left needs the user.

- [x] Delete the old files. Decided: `managerReportingPlan.md` went with the folder, `ignoreThis/` was deleted, old review history is discarded.
- [ ] Bundles and users: in Users and Bundles (`/permission/users`), find who held `studyCardAdmin` or `studyCardStudent` and give them the new `studyDecks` capabilities. Removing the group drops the old ones, so do this right after deploy.
- [ ] Mongo: drop `studydeck_deps`, `studycard_deps`, `studyimage_deps`, `studyimport_deps`, `cardschedule_deps`, `reviewlog_deps` (confirm the exact names in Compass first).
- [ ] Smoke test in the dev server: `/learn`, `/learn/admin`, and the Users and Bundles screen.

## Old `study` module

- [x] `src/app/study/` deleted whole (2026-12-11), including `managerReportingPlan.md`: the user chose not to keep the later report phases (per-person detail, hardest cards, a per-deck exam date).
- [x] `study/_lib` Anthropic side (`submitCardsTool`, prompts, `runGenerateCards`) discarded; the AI tools live in `learn/admin/claude/`.
- [x] Removed the `study_DEP` and `studyCard_DEP` reducer keys and their imports in `src/store/reducers/index.ts`.
- [x] Removed the two `study` rows from the table in `00_overview.md` ("Other planning docs").
- [x] `src/app/agTest/ignoreThis/` deleted.
- [x] The old paste pipeline (`study/usePicturePaste.ts`, `studyPasteLogic.ts`, `studyImageSqueeze.ts`, `imageEncoder.ts`) is superseded by `src/app/storedImage/pastedImage/`. Nothing to port; it goes with the folder.

## Test surface

- [ ] `src/app/storedImage/page.tsx` and `_components/StoredImageWorkspace.tsx` exist to try the module end to end (paste, save, view). Decide whether to keep them as an admin tool, fold them into the `learn/admin` deck-creation UX (step 3), or delete them. They are in no nav menu.

## Mongo

The old models were renamed with a `_DEP` suffix in `src/app/study/StudyModels.ts` so they cannot collide with the new ones. Loading them creates empty collections.

- [ ] Drop the old collections: `studydeck_deps`, `studycard_deps`, `studyimage_deps`, `studyimport_deps`, `cardschedule_deps`, `reviewlog_deps` (confirm the exact names in Compass; Mongoose lowercases and pluralizes the model name).

## `deleteUserReferences`

- [x] `src/app/auth/_lib/deleteUserReferences.ts`: the old `CardScheduleModel` and `ReviewLogModel` imports and their lines were removed, the new `ReviewLogModel` is un-aliased, and the comment is updated.

## Permissions

- [x] Removed the `studyCardAdmin` and `studyCardStudent` resources and the whole `study` group (`src/permission/groups/study.ts`, and its entry in `groups/index.ts`).
- [ ] Before removing them, check which bundles (Users and Bundles, `/permission/users`) and users hold those capabilities, and give them the new `studyDecks` capabilities instead.

## Left behind by the build (add as we go)

- [ ] `getCurrentUserSaId` is copied inline in `claudeSession`, `formTemplate`, `prepayLetters/config`, `prepayLetters/upsellPriorities`, `quickSend/storedTemplates` and `qbo/connection` routes. The shared version is now `src/app/auth/_lib/currentUserServer.ts`. Optional: switch those routes to it.
- [ ] `src/lib/api/api.ts`: `getAccessTokenFromCookie` can never find the token (the access cookie is `httpOnly`), so the proactive refresh in `ensureValidToken` never runs. Marked with a `TODO(review)`. Decide whether to drop it or expose the expiry another way. Related and also unverified: whether the proxy's refreshed access cookie reaches the `storedImage` GET route on the same request. `StoredImage` retries once after calling `refreshSession()`, which covers it either way.
- [ ] `storedImage` has a GET route (`src/app/storedImage/api/[imageKey]/route.ts`) outside `createRpcHandler`, the first of its kind. If the pattern is kept, document it in `src/lib/api/api.readme.md`, and consider a shared helper.
- [ ] Relational delete registry (`src/lib/relationalDelete/`, `src/app/studyDeletion/`): `storedImage` is wired. Add `remove` and `assessRemove` as each module is built (`storedPDF`, `studyDecks`, `studyCards`, and the rest), and add the `children` entry for `storedImage` (rule `block`) when `studyCards` is built. Once it has proved itself, consider turning `relationalDelete.readme.md` into a skill or a section of `data-module`, and add a row for it to the skills table in `AGENTS.md`.
- [ ] Registry location: the engine is already neutral (`src/lib/relationalDelete/`). If the pattern is kept and standardized, the study registry could move to a neutral home such as `src/lib/api/relationalDeleteRegistries/`. Only `src/app/studyDeletion/` would move, and `studyDeletionRegistry.ts` is the only file that imports every study model.
- [ ] Engine quirk: with a cycle, `assessDeletion` lists the record being deleted as its own cascade (documented in `relationalDelete.assessCascade.test.ts`). It is still deleted once. No cycle exists in the study graph. If one ever does, seed the plan with the starting keys.
- [ ] Optional tests: the pure image and paste logic (`pastedImageSqueeze.ts` including the tall-image width cap, `shouldCapturePaste`, `findClipboardImage`, `detectImageMimeType`, `maxBase64Length`). Only the deletion engine has tests so far.
- [ ] Test pictures: the meaningless pictures stored while trying `/storedImage` are deleted by hand through the page.
- [x] `src/app/study/pdfChunker.ts` and `studyChunkPlan.ts` (multi-page chunks for Claude) are not reused by `storedPDF`, which cuts one page at a time in `src/app/storedPDF/_lib/pdfPageSplitter.ts`. They go with the `study` folder.
- [ ] `src/app/storedPDF/page.tsx` and `_components/StoredPdfWorkspace.tsx` are a test surface like `/storedImage`: decide whether to keep, fold into `learn/admin`, or delete. In no nav menu.
- [ ] `react-pdf` is in `package.json` but nothing in the code imports it. If the `StoredPdf` component ends up using a plain `<iframe>` or link, decide whether to keep the dependency.
- [ ] `storedPdfClient.ts` and `storedPdfUploadThunk.ts` call the route without `createStandardThunk`, because a request's pages (about 4 MB of base64) would sit in an action's `meta.arg`. This is the second use of that pattern (the old `study` import is the first). If it appears again, consider a thunk factory option that keeps the params out of the action.
- [ ] `storedPDF` has a second route outside `createRpcHandler` (`src/app/storedPDF/api/[pdfKey]/route.ts`, after the picture route). Both repeat the same pattern: check the capability, parse, answer with plain HTTP statuses, cache immutably. If the pattern is kept, document it in `src/lib/api/api.readme.md` and consider a shared helper for the `failure` response and the capability check.
- [ ] `StoredPdfPageCanvas.tsx` sets the PDF.js worker from a CDN (`//unpkg.com/pdfjs-dist@<version>/...`, at `pdfjs.version`). It was chosen because pnpm keeps `pdfjs-dist` out of our `node_modules`, so the usual local `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)` cannot resolve. For an internal tool, serve it from our own origin: add `pdfjs-dist` as a direct dependency at the same version as `react-pdf` uses (5.4.296 when this was written), and use the local import. Until then the viewer needs access to unpkg.com.
- [x] The piece 3 measurement surface (`useClaudeCardsMeasure.ts`, `ClaudeCardsMeasureWorkspace`, `MeasurementTable`, `buildCallMeasurements`, `estimateTokensPerPage`, `formatSeconds`, the `MEASURE_*` constants) was deleted in piece 4 (2026-12-07). The route and `resolveStoredPdfPages` stay, and the route still returns and logs `measure`.
- [ ] The card-writing screen (`src/app/learn/admin/claude/`: `page.tsx`, `ClaudeCardsWorkspace`, `ClaudeCardsConversation`, `ProposalsPanel`, `AttachPagesPanel`) is opened by the "Write cards with Claude" button in the card column (`learn/admin/_components/WriteCardsWithClaudeButton.tsx`), and is in no nav menu. The PDF tab, the PDF viewer panel and the deck and section pickers were removed on 2026-12-07 (PDF reading is out of scope; a card carries its source page in its note). `AttachPagesPanel` is the one temporary part: it goes once the manager no longer has to attach the first pages by hand (kept unchanged by decision, for now).
- [ ] The joined range route (`api/[pdfKey]/route.ts`), `readPdfPageRange` and `joinPdfPages` are used by no screen. They are for download and the AI. A range read has no page cap (the user chose that to see how it behaves). The 10 to 26 s that 20 pages took on the dev machine was never isolated: pdf-lib waits a tick every 100 objects while loading and every 50 while saving, and a tick measured 15 ms on this Windows machine (a synthetic test showed 21 pages going from 1.3 s to 80 ms with the waits off, but it did not reproduce 26 s). Before a download is built, read the joined route's `Server-Timing` header (`auth`, and `read-and-join` as one figure; split it by timing inside `readPdfPageRange` if the join needs isolating) to time the real join, then try `PDFDocument.load(bytes, { parseSpeed: Infinity, updateMetadata: false })` and `save({ objectsPerTick: Infinity })`. Add a page cap or a larger `maxDuration` if a big range is slow or out of memory on the platform.
- [ ] The page cache (`storedPDF/pageCache/`) is a second use of "Redux holds the status, a module-level `Map` holds the bytes" (the first is `storedImage/pastedImage/`). If it appears a third time, consider a shared helper. Hot-reload behavior of the cache module was not tested; the viewer offers "Load it again" if the store says loaded but the cache is empty.
- [ ] An unfinished PDF upload whose uploader never returns stays in the list forever. There is no age limit or sweep. Delete it by hand on `/storedPDF`.
- [x] The `studyDecks` permission group file was deleted (a group may not be empty). Recreated with the `studyDecks` resource.
- [x] `src/store/reducers/index.ts` card slice import renamed back to `studyCardReducer`.
- [x] The old `StudyDeck` and `StudyCard` types (name clash with the new ones) went with the folder.
- [ ] `studyCards` `save` imports `StudyDeckModel` and `StoredImageModel` for existence checks (a child reading its parent's model, see the nesting rule in `01_dataRequirements.md`). If more modules need it, consider a small shared "exists" helper.
- [ ] The old `study` group (`studyCardAdmin`, `studyCardStudent`) and the new `studyDecks` group both appear in Users and Bundles until the old one is removed. Bundles need the new `studyDecks` capabilities added by hand.
- [ ] Two modules read `StudyDeckModel` and the user model for existence checks only: `studyCards` `save` (deck, picture) and `deckAssignments` `save` (deck, user). That is now three or four copies of "does this key exist". If it grows again, add the small shared "exists" helper noted above.
- [ ] `deckAssignments` `save` replaces an assignment by deleting the old one first, then inserting (not a transaction). If the insert fails the user is left with no assignment. Accepted on purpose over two live ones; revisit if it ever bites.
- [x] `deckAssignments` `assessRemove` was added with `reviewLogs`, so unassigning and replacing can warn with the review count.
- [x] `deleteUserReferences` old imports dropped and the new `ReviewLogModel` un-aliased (see above).
- [ ] The old `study` module's `CardScheduleModel` and `ReviewLogModel` are keyed on `userName` alone. The new design has no stored schedule and keys the log on the assignment; the old collections are dropped under "Mongo".
- [x] Old review history is not migrated (decided 2026-12-11: discard). The old module kept it per user and the new one per assignment.
- [ ] The planning docs live in `src/app/agTest/planning/` but the UI is in `src/app/learn/`. When they move (to `src/app/learn/planning/` or similar), update every path in them and the comment at the top of `src/permission/groups/studyDecks.ts`, which still points at `src/app/agTest/planning`.- [ ] `usePasteCapture` (the Ctrl+V listener in `src/app/storedImage/pastedImage/`) is used only by the `/storedImage` test page since the card editor chose a Paste picture button. If that page is deleted, decide whether to keep the hook. The `/storedImage` and `/storedPDF` test pages were **kept on purpose** at the end of step 4.
- [x] `src/app/study/review/_components/AnswerField.tsx` and `EditCardDialog.tsx` (old module) were the model for the new answer editor and card form, which were rewritten in `src/app/learn/admin/_components/` (`AnswerEditor`, `LineListEditor`, `CardFormDialog`). Nothing to port; they go with the `study` folder.
- [ ] `userCapabilities.listUsers` (a `UserSummary` list, gated by `userCapabilities.read`) now overlaps with `auth` `getAllUsers` (`users.read`, a `User` list with no hash). The permission screens could read `authSelect.users` instead and `listUsers` could go. Not done on purpose: it is a refactor of a working screen, and the two have different gates.
- [ ] `grantDirectCapabilities` is shared by `userCapabilities` `addDirect` and `deckAssignments` `save`. `STUDY_LEARNER_CAPABILITIES` in `deckAssignmentConst.ts` will need `studySession` additions if step 7 gives the learner anything else to call. Update it with that step, and update the manager-bundle reminder in `01_dataRequirements.md`.
- [ ] The Assignments and Progress tabs name people through the client-side learner join (`learnerSelect`), so they need `users.read` and `employees.read` on top of their own reads. If that proves awkward for a manager, the alternative is a server-side join in `getDeckProgress`, which would then need no names on the client.
- [ ] `StudyCardDoc.tags`, `CARD_TAG_MAX_COUNT` and `CARD_TAG_MAX_CHARS` are carried in the model, the schema and `isSameCardContent` but have **no UI by decision**. If tags are still unused when the old module is removed, decide whether to drop them (a small change to a shared type, so run `npx tsc --noEmit` after).
