# Cleanup phase

The checklist for removing the old code once agTest replaces it. Add a line here **whenever we leave something old behind** while building, so nothing is forgotten.

> **Agents:** do not start this until the user says agTest is ready. Until then, only add lines.

## Old `study` module

- [ ] Move `src/app/study/managerReportingPlan.md` into `agTest/planning` (needed for step 5a), then delete `src/app/study/` whole.
- [ ] Port or discard what `study/_lib` holds for the Anthropic side (`submitCardsTool`, prompts, `runGenerateCards`). AI tools belong in agTest.
- [ ] Remove the `study_DEP` and `studyCard_DEP` reducer keys and their imports in `src/store/reducers/index.ts`.
- [ ] Remove the two `study` rows from the table in `00_overview.md` ("Other planning docs").
- [ ] `src/app/agTest/ignoreThis/` (`CatA.txt`, `CatASupplement.txt`, `CatE.txt`): decide whether to keep, move or delete.
- [ ] The old paste pipeline (`study/usePicturePaste.ts`, `studyPasteLogic.ts`, `studyImageSqueeze.ts`, `imageEncoder.ts`) is superseded by `src/app/storedImage/pastedImage/`. Nothing to port; it goes with the folder.

## Test surface

- [ ] `src/app/storedImage/page.tsx` and `_components/StoredImageWorkspace.tsx` exist to try the module end to end (paste, save, view). Decide whether to keep them as an admin tool, fold them into the `agTest/admin` deck-creation UX (step 3), or delete them. They are in no nav menu.

## Mongo

The old models were renamed with a `_DEP` suffix in `src/app/study/StudyModels.ts` so they cannot collide with the new ones. Loading them creates empty collections.

- [ ] Drop the old collections: `studydeck_deps`, `studycard_deps`, `studyimage_deps`, `studyimport_deps`, `cardschedule_deps`, `reviewlog_deps` (confirm the exact names in Compass; Mongoose lowercases and pluralizes the model name).

## `deleteUserReferences`

- [ ] `src/app/auth/_lib/deleteUserReferences.ts` still imports `CardScheduleModel` and `ReviewLogModel` from `@/app/study/StudyModels`. Replace them with the new `cardSchedules` and `reviewLogs` models (added with those modules) and update the comment above the function.

## Permissions

- [ ] Remove the `studyCardAdmin` and `studyCardStudent` resources and the whole `study` group (`src/permission/groups/study.ts`, and its entry in `groups/index.ts`).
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