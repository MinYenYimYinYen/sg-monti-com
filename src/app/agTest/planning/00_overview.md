# agTest: overview

agTest replaces `src/app/study`. **Never import from `study`**: it will be deleted once agTest is better. Name collisions with it are fine.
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
- [ ] 3. Plan the deck creation UX (images are part of this flow)
- [ ] 4. Create a deck
- [ ] 5. Plan deck-to-user assignment UX (manager)
  - [ ] 5a. User progress report (manager)
  - [ ] 5b. Deck creation, assignment and reporting are tabs in `agTest/admin`, gated by permission
- [ ] 6. Assign a deck to Luke
- [ ] 7. Plan the UX for a user with an assigned deck

## Where we left off

Goals agreed and this overview written. Step 1 done: data requirements are in `01_dataRequirements.md`, with open items listed at its bottom. Next: step 2.

## Rules

- Plan in phases. Do not plan later steps in detail early.
- Follow `AGENTS.md` and its skills (`data-module`, `permission`, and so on).
- Keep this file short. Put detail in other planning files.

## Other planning docs (read only when stated)

| File | Read when |
|---|---|
| `src/app/agTest/planning/01_dataRequirements.md` | **Before changing or implementing any data module in the plan** (step 2 onward), and when planning anything that touches their data, deletion or access |
| `src/app/study/study.readme.md` | Only to understand an old behavior before deciding what to rebuild. Never import from it |
| `src/app/study/managerReportingPlan.md` | Only when planning step 5a |

Add rows here as planning files are created, each with when an agent must read it.
