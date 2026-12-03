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
| `studySections` (under `studyDecks`) | A chapter of a book, or a skill in a job description: an ordered group of cards in a deck. Every card is in one. Learners never see them |
| `studyCards` (under `studySections`) | Cards. A card is just a card once made, whatever created it |
| `cardSchedules` (under `studyCards`) | **Not a data module.** Where one user stands on one card is derived from the `reviewLogs` of an assignment. The folder holds the pure scheduler and a select file, and no model, slice, API or registry entry |
| `reviewLogs` (under `studyCards`) | Append-only, one row per answer, within one assignment. The only stored study progress. Deleted with its assignment, its card, and the user |
| `deckAssignments` (under `studyDecks`) | One user's attempt at one deck. Progress belongs to it, so a fresh start is a new assignment. Deleted with the user |

Not a data module: **user progress**, and `cardSchedules` with it. Both are derived from `reviewLogs`, with no stored schedule and no stored "progress" (see `01_dataRequirements.md`).

## Workflow and status

Mark `[x]` when done.

- [x] 1. Define the data requirements for a clean deck (see `01_dataRequirements.md`)
  - Open items remain in its "Open for later" section. Resolve each one when building the module it affects in step 2.
- [ ] 2. Implement the data modules
  - [x] `storedImage`, with paste capture and delete, and the deletion engine and registry it introduced (`src/lib/relationalDelete/`, `src/app/studyDeletion/`). Tried by hand and covered by 24 engine tests
  - [x] `storedPDF`, one-page storage with upload (resume and stop), delete through the registry, a client page cache and a `react-pdf` page viewer (`StoredPdf`), and a server join kept for download and the AI. Tried by hand by the user and works. **Not verified: a text-heavy PDF and the expired-token (401) retry on a page load.** Left to rest until they present a problem
    - The test page `/storedPDF` is a dev tool, in no nav menu on purpose: consumers of the module build their own UI
    - Downstream, outside this module, with its own planning later: draw a box on a chapter's first page, the AI reads the box, the page range tells it where to look, and it makes a card per learning objective. **The AI will treat pages as pictures** (see `01_dataRequirements.md`, "storedPDF", "Downstream")
  - [x] `studyDecks`: model, `getAll` / `save` / `assessRemove` / `remove`, slice, selectors, hooks, registry entry and the `studyDecks` permission group. No UI yet, and not tried by hand. The draft/published `status` was removed (assignment is the access gate)
  - [x] `studySections`: model, `getByDeck` / `save` / `reorder` / `assessRemove` / `remove`, slice, selectors, hooks, the `studySection` registry entity (the deck now cascades to sections, which cascade to cards), and the `studyCards` folder **moved under it**. Cards gained a required `sectionKey` and a `reorder` op. No UI, not tried by hand
  - [x] `studyCards`: model, `getByDeck` / `save` / `assessRemove` / `remove`, slice, selectors, hooks, registry entries (card, the deck cascade, the picture block) and the **orphan sweep** it needed in the deletion engine. No UI, not tried by hand
  - [x] `deckAssignments`: model, `getAll` / `save` (with replace) / `remove`, slice, selectors, hook, the `deckAssignment` registry entity and the cascade from `studyDeck`, `deleteUserReferences`, and the `deckAssignments` and `studySession` resources. Plus `studyDecks/studySession` with `getMyAssignments`. No UI, not tried by hand
  - [x] `reviewLogs`: model, registry entity with cascades from `deckAssignment` and `studyCard`, `deleteUserReferences`, `assessRemove` on assignments (with its slice review, selector and `useDeckAssignmentRemoval` hook), and the student ops `getMyReviews` and `submitReview` in `studyDecks/studySession` (gated by `studySession.read` and `.write`). No UI, not tried by hand
  - [x] `cardSchedules`: **retired as a data module** (decided with the user). A schedule is a function of the ordered answers, so it is derived, not stored. The `cardSchedules/` folder is still to be created, with the scheduler, `isDue`, the goal-date cap and a select file, **when the algorithm is built** (not now)
- [ ] 3. Plan the deck creation UX (images are part of this flow)
  - `02_deckCreationUx.md` was **rewritten around sections** and is a proposal. Scope is settled: manual authoring first (deck -> ordered sections -> ordered cards, with pictures), AI assist as a separate later planning step. Seven screen decisions are open in its "Open decisions" table. Tick this step when the user confirms them
- [ ] 4. Create a deck
- [ ] 5. Plan deck-to-user assignment UX (manager)
  - [ ] 5a. User progress report (manager)
  - [ ] 5b. Deck creation, assignment and reporting are tabs in `agTest/admin`, gated by permission
- [ ] 6. Assign a deck to Luke
- [ ] 7. Plan the UX for a user with an assigned deck

## Where we left off

**Latest session (read this first).** Scope for the end goal was settled with the user, and the structure was built to match. (1) **Sections.** A deck is made of **sections** (a chapter of a book, or a skill in a job description; the name is generic on purpose). Every card is in exactly one, a manager who ignores sections keeps everything in one, and a learner never sees them. `studySections` is a new data module (`src/app/studyDecks/studySections/`) and **`studyCards` and `reviewLogs` moved under it** (`studyDecks/studySections/studyCards/...`, API path `/studyDecks/studySections/studyCards/api`). Membership is `card.sectionKey` (required), not an array on the section. Ordering is `sortOrder` on sections (in a deck) and cards (in a section), with a bulk `reorder` op on each that takes the complete key list. Deleting a section cascades to its cards, and the last section of a deck may be deleted (a new edition of the study material means re-creating sections; this erases progress on those cards, and `assessRemove` counts it first). Sections use the `studyDecks.*` capabilities. The deck registry entity now cascades to sections, not directly to cards. `studyCards` collection was empty when checked, so no migration was needed. See `01_dataRequirements.md` ("studySections"). (2) **`studySession` moved** from `agTest/` to `studyDecks/studySession/` (a derived module), and the **nesting rule was reworded**: data modules keep the strict rule, derived modules may import the data modules in their subtree or above and are leaves. (3) **Step 3 is rewritten around sections** in `02_deckCreationUx.md` (a proposal: deck -> ordered sections -> ordered cards, a section picker in the card editor, up and down buttons calling the bulk `reorder` ops, a section delete warning that counts cards and reviews, and "Add section" for a deck with none). It has seven open screen decisions for the user, and the AI path is a separate later planning step that the file leaves a slot for. **Not yet run:** `npx tsc --noEmit` (exports, route paths, a reducer key, the registry and the card shape changed), and nothing has been called by hand. The unit tests were not run either: `orderCardsForStudy`, `findReorderProblem`, `keysNeedingNewPosition` and the registry change have none. Older notes below still hold, except where they name old paths or say `studySession` is in agTest.

Step 1 done. Step 2 has started, and `storedImage` is finished: RPC `getAll`, `create`, `assessRemove` and `remove`; a plain GET route for the bytes; the `StoredImage` component; paste capture in `storedImage/pastedImage/`; and a test page at `/storedImage`. It was tried by hand and works. Deletion is a concept now: read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op.

**`storedPDF` is finished** and was tried by hand by the user, who found the viewer much better than the old browser-viewer approach (it even shows pages in a browser set to open PDFs in another app). The design was reworked with the user along the way: one page per stored piece, drawn one page at a time by `react-pdf` from a client page cache (Redux holds which pages are loaded, a module-level `Map` of Blobs holds the bytes, and one thunk writes both). Pages load almost instantly, and the OCR text layer is selectable. The server join (`readPdfPageRange`, `joinPdfPages`, the joined range route) is kept for download and the AI, and is used by no screen. The user decided there would be **no tests** for it for now, and **no nav entry**: `/storedPDF` is a dev tool, and consumers of the module build their own UI. It is documented in `01_dataRequirements.md` ("storedPDF").

**`studyDecks` is built** (`src/app/studyDecks/`), with no UI and not yet tried by hand. Ops: `getAll` (every deck, any status, the author's view), `save` (upsert on `deckKey`; identical content writes nothing; `createdBySaId` on insert only), `assessRemove` and `remove`. The permission group `studyDecks` (`src/permission/groups/studyDecks.ts`) was recreated with the resource `studyDecks` (`read`, `write`, `delete`), and the user agreed the study resources go in it. No test page was built.

**`studyCards` is built** (`src/app/studyDecks/studySections/studyCards/`), with no UI and not tried by hand. Ops: `getByDeck`, `save`, `assessRemove`, `remove`, on `/studyDecks/studyCards/api`. Decided with the user: the **answer** is a union on `format` with `text`, `points` and `steps` (groups and tables dropped as too much for one card), stored as **Mixed** with `parseCardAnswer` as the one gate; a card **stays in its deck**; a review is a plain knew-it or didn't, so nothing inside an answer is tracked; and studying each direction as a separate schedule is a **future idea only** (see `01_dataRequirements.md`, "studyCards"). The user also asked for the **orphan sweep** now: deleting a card, or a deck, deletes the pictures nothing else shows. That is a new engine feature (`orphanSweeps`, documented in the relational delete readme), and a picture a card shows is blocked from direct deletion. Slices now hear about cascades through `deletionResultMatcher.ts`, so `storedImage` and `studyCard` drop what any delete removed.

**Not covered by tests: the orphan sweep.** The 24 existing engine tests still pass, but none exercises `orphanSweeps`. Ask the user whether to add tests (the fake registry in `src/__tests__/lib/relationalDelete/relationalDeleteTestHelpers.ts` would need `orphanSweeps` support).

**`deckAssignments` is built** (`src/app/studyDecks/deckAssignments/`), with no UI and not tried by hand. Decided with the user: the key is a client-minted UUID `assignmentKey`, and `{ userName, deckKey }` is **not unique in the database**, so the same deck can be assigned again later for a **fresh start** (study it, take the exam, retake it a year on with no history). The `save` op enforces **one live assignment per user and deck**: a second one is refused unless `replacesAssignmentKey` names the existing one, which is then deleted first with its progress. **Progress belongs to the assignment**, so `reviewLogs` carry `assignmentKey` and cascade from the `deckAssignment` registry entity (that replaces the old "unassign keeps history" rule). The deck's draft/published `status` was **removed**: a student only reaches a deck through an assignment. `goalDate` is a `yyyy-MM-dd` string, and `dateStrings.isDateString` was added to check it. `assessRemove` now exists, and counts the reviews that would go.

**The student side** is `src/app/studyDecks/studySession/` (it was first built in `agTest/`, and **moved** because how a session is read is a domain concept: see the nesting rule in `01_dataRequirements.md`, which now separates data modules from derived ones), with three ops: `getMyAssignments` and `getMyReviews` (`studySession.read`) and `submitReview` (`studySession.write`). It is a capability for using those handlers, not for anyone's data (it needs no verb per handler), and each handler takes the caller from the session, never the request. Both new resources, `deckAssignments` and `studySession`, are in the `studyDecks` permission group.

**`reviewLogs` is built** (`src/app/studyDecks/studySections/studyCards/reviewLogs/`), with no UI and not tried by hand. Decided with the user: **`cardSchedules` is not a data module.** A card's state (phase, step, interval, ease, due time) is a function of the ordered answers on an assignment, so it is derived from `reviewLogs`, not stored. That keeps the log the single source of truth, so a change to the algorithm re-derives everyone's schedule with no migration, and a stored schedule could only go stale. A review row has `reviewKey` (client-minted UUID), `assignmentKey`, `userName`, `cardKey`, `deckKey`, `outcome` (`knew` | `missed`) and `reviewedAt`: a full ISO instant **stamped by the server on insert**, as a string, with `timestamps: false`. A missed card must come back in minutes, so the log needs real instants, not days. `submitReview` is **insert-only**: a repeat of the same key and answer returns the stored row and writes nothing, so a retry or a double click never counts twice, and the same key with a different answer is refused. Collisions are not the worry (UUIDs are trusted, as everywhere else); a log row is the one place a repeat of the same key would do harm, so the write is `$setOnInsert`. `repetitions` and `phaseBefore` from the old module were dropped: the first was never read and the second is recomputed by the fold.

**Start here next: the algorithm, or step 3.** The remaining step 2 work is not a data module. When the study screen needs it, create `src/app/studyDecks/studySections/studyCards/cardSchedules/` (the name was kept on purpose) with the pure scheduler (a port of the old SM-2 in `src/app/study/studyScheduler.ts`: learning steps of 1 and 10 minutes, ease 2.5, floor 1.3, intervals 1 to 365 days, relearning step 10 minutes), `isDue`, the goal-date cap and a select file. The select file takes `goalDate` as an argument and reads no assignment slice; the selector in `studySession` that joins logs and the assignment passes it in. Decided there: add `src/lib/primatives/dates/dateTimeStrings.ts` beside `dateStrings.ts` for ISO instants (`now`, `addMinutes`, `addDays`, `isAtOrBefore`, `dayOf`), so no `Date` object leaks out of the helpers, and the goal cap is "no card due later than 2 days before `goalDate`, none earlier than the minimum interval from now" (it only moves a due date earlier, so it does not change SM-2's interval or ease, and it bunches cards before the goal, which step 7's pacing must expect). Review-phase cards may be due on an instant or on a calendar day as Anki does: because the schedule is derived, that can be switched later with no migration. **Open until step 7:** where the fold runs (browser or server) and whether a long history is too heavy to send (about 5,000 rows for a 500-card deck, a guess), and how daily pacing from `goalDate` replaces the old fixed 20 new cards a day.

**A reducer name note:** `src/store/reducers/index.ts` imports the new card reducer as `deckCardReducer` because the old module's `studyCardReducer` import is still there. Rename it back when the old `study` module is removed (see `90_cleanupPhase.md`).

**The downstream plan, outside `storedPDF`.** The user draws a box around a chapter's learning objectives on its first page and sets the chapter's page range. The AI reads the box, uses the range to find where each objective is answered, and makes a flash card per objective. **Decided: the AI will treat pages as pictures and accept the higher token cost**, because the documents have useful figures and not every PDF has OCR (the one tried does). That is the AI step's work, with its own planning: render a page to an image, crop the box, and send it (see `01_dataRequirements.md`, "Downstream"). `StoredPdfPageCanvas` already takes an `overlay` slot and reports the page's size for it.

Not verified, so do not assume it works:
- A text-heavy PDF (Word, InDesign) has not been stored or measured. It could inflate, since each page carries its own copy of the fonts it uses. Left to rest until it presents a problem.
- The expired-token (401) retry on a stored PDF page. `fetchStoredPdfPage` calls `refreshSession()` once and retries, but the user has not exercised it by deleting `sg_access_token` and keeping `sg_refresh_token`. The same unverified question exists for image loads, where it may be handled by the proxy or by the retry in `StoredImage`; we never confirmed which.
- A `npx tsc --noEmit` run after the reducer, `can`, `api.ts`, `StudyDeletionEntity`, `storedPdf` and `storedPdfPageCache` reducer changes, and after the `deckAssignments` work: `StudyDeckDoc` lost `status`, `StudyDeletionEntity` gained `deckAssignment`, the `deckAssignment` and `studySession` reducers were added, the `can` tree gained `deckAssignments` and `studySession` (and its `write` verb), `StudyDeletionEntity` gained `reviewLog`, and `deleteUserReferences` changed (it now imports the new review log model, aliased `AssignmentReviewLogModel`).
- Nothing in `deckAssignments`, `reviewLogs` or `studySession` has run: no op was called, and the replace rule, `isDateString`, `buildMyAssignments`, `judgeStoredReview` and the double-parent deletion (a review reached through both its card and its assignment) have no tests. The user said it is not yet time to test the algorithm; tests for the rest were not requested.

For the user to do: add the `storedDocuments` capabilities (`storedImage` and `storedPdf`) to the student and admin bundles in Users and Bundles (`/permission/users`) when they want them. The group was renamed from `studyDecks`, but existing grants still work because a capability is only `resource.verb`. Also run `npx tsc --noEmit` (the `can` tree and `groups/index.ts` changed). Test pictures should be deleted through `/storedImage`. The new `studyDecks` group resources (`studyDecks`, `studyCards`, `deckAssignments`, `studySession`) are in no bundle either: a student bundle should hold `studySession.read` and **none** of the others (they list everyone's data), and a manager bundle the rest.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills (`data-module`, `permission`, and so on).
- Keep this file short. Put detail in other planning files.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `src/app/agTest/planning/01_dataRequirements.md` | **Before changing or implementing any data module in the plan** (step 2 onward), and when planning anything that touches their data, deletion or access |
| `src/lib/relationalDelete/relationalDelete.readme.md` | Before adding or changing a `remove` op, or a module that points at another record |
| `src/app/agTest/planning/02_deckCreationUx.md` | When planning or building step 3 or 4 (creating a deck and its cards, with pictures). It is a proposal until the user confirms its decisions |
| `src/app/agTest/planning/90_cleanupPhase.md` | When leaving anything old behind (add a line), and when the user says it is time to remove the old code |
| `src/app/study/study.readme.md` | Only to understand an old behavior before deciding what to rebuild. Never import from it |
| `src/app/study/managerReportingPlan.md` | Only when planning step 5a |

Add rows here as planning files are created, each with when an agent must read it.
