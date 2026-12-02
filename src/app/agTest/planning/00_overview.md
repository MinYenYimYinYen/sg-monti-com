# agTest: overview

agTest replaces `src/app/study`. **Never import from `study`**: it will be deleted once agTest is better. TypeScript name collisions with it are fine, but Mongo model names are global at runtime: the old models carry a `_DEP` suffix, and a new model must never reuse an old name (see `90_cleanupPhase.md`).
agTest is a feature module, not a data module. It defines the prompt instructions for `src/app/anthropic`, and may define tools (other modules may define tools too).

> **Agents:** read this file first in every conversation. Read other planning files only when the table at the bottom says to.
> Before ending a conversation, update "Status" and "Where we left off".

## Goal

An Anki-style deck experience for licensing exams, built from single-responsibility data modules. We are not reproducing the old deck-creation logic. What to learn from `study` is decided per module, when that module is built.

## Data modules (planned)

> **Agents:** read `src/app/agTest/planning/01_dataRequirements.md` before changing or implementing any module below. It holds the folder layout, nesting and dependency rules, conventions, per-module fields, deletion rules and access.

| Module | Responsibility |
|---|---|
| `storedPDF` | Store a PDF as one-page Mongo documents, and serve any page range. Knows nothing about cards |
| `storedImage` | Store images. Knows nothing about cards |
| `studyDecks` | Decks |
| `studyCards` (under `studyDecks`) | Cards. A card is just a card once made, whatever created it |
| `cardSchedules` (under `studyCards`) | Where one user stands on one card. Deleted with the user |
| `reviewLogs` (under `studyCards`) | Append-only, one row per answer. Deleted with the user |
| `deckAssignments` (under `studyDecks`) | Which user has which deck. Deleted with the user |

Not a data module: **user progress**. It is derived from `cardSchedules` and `reviewLogs`, with no separate stored "progress" (see `01_dataRequirements.md`).

## Workflow and status

Mark `[x]` when done.

- [x] 1. Define the data requirements for a clean deck (see `01_dataRequirements.md`)
  - Open items remain in its "Open for later" section. Resolve each one when building the module it affects in step 2.
- [ ] 2. Implement the data modules
  - [x] `storedImage`, with paste capture and delete, and the deletion engine and registry it introduced (`src/lib/relationalDelete/`, `src/app/studyDeletion/`). Tried by hand and covered by 24 engine tests
  - [x] `storedPDF`, one-page storage with upload (resume and stop), delete through the registry, a client page cache and a `react-pdf` page viewer (`StoredPdf`), and a server join kept for download and the AI. Tried by hand by the user and works. **Not verified: a text-heavy PDF and the expired-token (401) retry on a page load.** Left to rest until they present a problem
    - The test page `/storedPDF` is a dev tool, in no nav menu on purpose: consumers of the module build their own UI
    - Downstream, outside this module, with its own planning later: draw a box on a chapter's first page, the AI reads the box, the page range tells it where to look, and it makes a card per learning objective. **The AI will treat pages as pictures** (see `01_dataRequirements.md`, "storedPDF", "Downstream")
  - [x] `studyDecks`: model, `getAll` / `save` / `assessRemove` / `remove`, slice, selectors, hooks, registry entry and the `studyDecks` permission group. No UI yet, and not tried by hand
  - [x] `studyCards`: model, `getByDeck` / `save` / `assessRemove` / `remove`, slice, selectors, hooks, registry entries (card, the deck cascade, the picture block) and the **orphan sweep** it needed in the deletion engine. No UI, not tried by hand
  - [ ] `deckAssignments`, `cardSchedules`, `reviewLogs`. Each needs its `remove` ops and its registry entry before it counts as done
- [ ] 3. Plan the deck creation UX (images are part of this flow)
- [ ] 4. Create a deck
- [ ] 5. Plan deck-to-user assignment UX (manager)
  - [ ] 5a. User progress report (manager)
  - [ ] 5b. Deck creation, assignment and reporting are tabs in `agTest/admin`, gated by permission
- [ ] 6. Assign a deck to Luke
- [ ] 7. Plan the UX for a user with an assigned deck

## Where we left off

Step 1 done. Step 2 has started, and `storedImage` is finished: RPC `getAll`, `create`, `assessRemove` and `remove`; a plain GET route for the bytes; the `StoredImage` component; paste capture in `storedImage/pastedImage/`; and a test page at `/storedImage`. It was tried by hand and works. Deletion is a concept now: read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op.

**`storedPDF` is finished** and was tried by hand by the user, who found the viewer much better than the old browser-viewer approach (it even shows pages in a browser set to open PDFs in another app). The design was reworked with the user along the way: one page per stored piece, drawn one page at a time by `react-pdf` from a client page cache (Redux holds which pages are loaded, a module-level `Map` of Blobs holds the bytes, and one thunk writes both). Pages load almost instantly, and the OCR text layer is selectable. The server join (`readPdfPageRange`, `joinPdfPages`, the joined range route) is kept for download and the AI, and is used by no screen. The user decided there would be **no tests** for it for now, and **no nav entry**: `/storedPDF` is a dev tool, and consumers of the module build their own UI. It is documented in `01_dataRequirements.md` ("storedPDF").

**`studyDecks` is built** (`src/app/studyDecks/`), with no UI and not yet tried by hand. Ops: `getAll` (every deck, any status, the author's view), `save` (upsert on `deckKey`; identical content writes nothing; `createdBySaId` on insert only), `assessRemove` and `remove`. The permission group `studyDecks` (`src/permission/groups/studyDecks.ts`) was recreated with the resource `studyDecks` (`read`, `write`, `delete`), and the user agreed the study resources go in it. No test page was built.

**`studyCards` is built** (`src/app/studyDecks/studyCards/`), with no UI and not tried by hand. Ops: `getByDeck`, `save`, `assessRemove`, `remove`, on `/studyDecks/studyCards/api`. Decided with the user: the **answer** is a union on `format` with `text`, `points` and `steps` (groups and tables dropped as too much for one card), stored as **Mixed** with `parseCardAnswer` as the one gate; a card **stays in its deck**; a review is a plain knew-it or didn't, so nothing inside an answer is tracked; and studying each direction as a separate schedule is a **future idea only** (see `01_dataRequirements.md`, "studyCards"). The user also asked for the **orphan sweep** now: deleting a card, or a deck, deletes the pictures nothing else shows. That is a new engine feature (`orphanSweeps`, documented in the relational delete readme), and a picture a card shows is blocked from direct deletion. Slices now hear about cascades through `deletionResultMatcher.ts`, so `storedImage` and `studyCard` drop what any delete removed.

**Not covered by tests: the orphan sweep.** The 24 existing engine tests still pass, but none exercises `orphanSweeps`. Ask the user whether to add tests (the fake registry in `src/__tests__/lib/relationalDelete/relationalDeleteTestHelpers.ts` would need `orphanSweeps` support).

**Start here next: `deckAssignments`**, then `cardSchedules` and `reviewLogs`. Read `01_dataRequirements.md` and the relational delete readme first, and add each one's cascade child entry on `studyDeck` (assignments) and `studyCard` (schedules, logs), plus `deleteUserReferences`. `deckAssignments` brings the student-facing filter (published and assigned to the caller), which `getAll` and `getByDeck` do not have. `cardSchedules` fields and the scheduler are still open.

**A reducer name note:** `src/store/reducers/index.ts` imports the new card reducer as `deckCardReducer` because the old module's `studyCardReducer` import is still there. Rename it back when the old `study` module is removed (see `90_cleanupPhase.md`).

**The downstream plan, outside `storedPDF`.** The user draws a box around a chapter's learning objectives on its first page and sets the chapter's page range. The AI reads the box, uses the range to find where each objective is answered, and makes a flash card per objective. **Decided: the AI will treat pages as pictures and accept the higher token cost**, because the documents have useful figures and not every PDF has OCR (the one tried does). That is the AI step's work, with its own planning: render a page to an image, crop the box, and send it (see `01_dataRequirements.md`, "Downstream"). `StoredPdfPageCanvas` already takes an `overlay` slot and reports the page's size for it.

Not verified, so do not assume it works:
- A text-heavy PDF (Word, InDesign) has not been stored or measured. It could inflate, since each page carries its own copy of the fonts it uses. Left to rest until it presents a problem.
- The expired-token (401) retry on a stored PDF page. `fetchStoredPdfPage` calls `refreshSession()` once and retries, but the user has not exercised it by deleting `sg_access_token` and keeping `sg_refresh_token`. The same unverified question exists for image loads, where it may be handled by the proxy or by the retry in `StoredImage`; we never confirmed which.
- A `npx tsc --noEmit` run after the reducer, `can`, `api.ts`, `StudyDeletionEntity`, `storedPdf` and `storedPdfPageCache` reducer changes.

For the user to do: add the `storedDocuments` capabilities (`storedImage` and `storedPdf`) to the student and admin bundles in Users and Bundles (`/permission/users`) when they want them. The group was renamed from `studyDecks`, but existing grants still work because a capability is only `resource.verb`. Also run `npx tsc --noEmit` (the `can` tree and `groups/index.ts` changed). Test pictures should be deleted through `/storedImage`.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills (`data-module`, `permission`, and so on).
- Keep this file short. Put detail in other planning files.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `src/app/agTest/planning/01_dataRequirements.md` | **Before changing or implementing any data module in the plan** (step 2 onward), and when planning anything that touches their data, deletion or access |
| `src/lib/relationalDelete/relationalDelete.readme.md` | Before adding or changing a `remove` op, or a module that points at another record |
| `src/app/agTest/planning/90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to remove the old code |
| `src/app/study/study.readme.md` | Only to understand an old behavior before deciding what to rebuild. Never import from it |
| `src/app/study/managerReportingPlan.md` | Only when planning step 5a |

Add rows here as planning files are created, each with when an agent must read it.
