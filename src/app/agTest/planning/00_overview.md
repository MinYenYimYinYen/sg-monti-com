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
| `storedPDF` | Store a PDF as 5-page Mongo documents, and reassemble it. Knows nothing about cards |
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
  - [ ] `storedPDF` (next, built on its own)
  - [ ] `studyDecks`, `studyCards`, `deckAssignments`, `cardSchedules`, `reviewLogs`. Each needs its `remove` ops and its registry entry before it counts as done
- [ ] 3. Plan the deck creation UX (images are part of this flow)
- [ ] 4. Create a deck
- [ ] 5. Plan deck-to-user assignment UX (manager)
  - [ ] 5a. User progress report (manager)
  - [ ] 5b. Deck creation, assignment and reporting are tabs in `agTest/admin`, gated by permission
- [ ] 6. Assign a deck to Luke
- [ ] 7. Plan the UX for a user with an assigned deck

## Where we left off

Step 1 done. Step 2 has started, and `storedImage` is finished: RPC `getAll`, `create`, `assessRemove` and `remove`; a plain GET route for the bytes; the `StoredImage` component; paste capture in `storedImage/pastedImage/`; and a test page at `/storedImage`. It was tried by hand and works. Deletion is a concept now: read `src/lib/relationalDelete/relationalDelete.readme.md` before adding any `remove` op.

**Start here next: `storedPDF`, built on its own.** Before building it:
1. Read `01_dataRequirements.md` ("storedPDF", "Deletion", "Access") and the relational delete readme. A PDF is free to delete today, but it still needs an `assessRemove` and `remove` op and a registry entry in `studyDeletion/studyDeletionRegistry.ts` (with no children).
2. Ask the user which permission group `storedPdf` goes in. The expected answer is the existing `studyDecks` group.
3. Decide the open item "PDF reassembly confirmation", and the byte limits (a `PDF_CHUNK_BYTE_LIMIT` constant, agreed with the user; the platform request limit is about 4.5 MB, and base64 adds a third).

Not verified, so do not assume it works:
- The expired-token case for image loads. Delete `sg_access_token`, keep `sg_refresh_token`, then reload an image. It may be handled by the proxy, or by the retry in `StoredImage`; we never confirmed which.
- A `npx tsc --noEmit` run after the reducer, `can` and `api.ts` changes.

For the user to do: add the `studyDecks` capabilities to the student and admin bundles in Users and Bundles (`/permission/users`) when they want them. Test pictures should be deleted through `/storedImage`.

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
