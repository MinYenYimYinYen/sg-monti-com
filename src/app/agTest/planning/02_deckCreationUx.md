# Deck creation UX (step 3)

> **Agents:** read this only when planning or building step 3 or 4 (creating a deck and its cards). Read `00_overview.md` first.
> **Status: proposed.** The decisions below marked *proposed* are recommendations the user has not confirmed yet. Do not build from them until the user confirms or changes each one.

## Scope

- **In scope:** authoring a deck and its cards by hand, with pictures.
- **Out of scope, with a slot left for it:** AI card generation from a PDF box (the downstream plan in `01_dataRequirements.md`, "storedPDF"). It gets its own planning. When it arrives it raises one question this step does not answer: whether AI-made cards wait for review (a card-level state, since decks have no draft state).

## What the built modules give the screen

- `useStudyDecks()` loads every deck and returns `saveDeck`. `useStudyCards(deckKeys)` loads cards and returns `saveCard`. Both save with `force: true`, and an unchanged save writes nothing.
- Keys (`deckKey`, `cardKey`, `imageKey`) are minted client-side with `crypto.randomUUID()` when the thing is first made.
- A card is `prompt`, `answer` (`text`, `points` or `steps`), `note`, `tags`, `sortOrder` and `image: { imageKey, crop } | null`. Limits are in `studyCardConst.ts` and `studyDeckConst.ts`: the screen shows counters from those constants and never copies a number.
- A card **stays in its deck**. There is no move.
- Pasting a picture only queues it in memory (`usePastedImage`, `usePasteCapture`). Nothing is stored until `storeImage`, which is insert-only, so a retry is safe.
- `StoredImage` renders the whole picture, from loaded metadata. **It has no crop support.** A crop needs a new component.
- Deleting goes through `useStudyDeckRemoval` and `useStudyCardRemoval`, which assess first, and a deck delete cascades to its cards, assignments, reviews and pictures nothing else shows.
- Capabilities the screen needs: `studyDecks.read|write|delete`, `studyCards.read|write|delete`, `storedImage.read|write`. None is in a bundle yet. Which of them `GatedPanel` can require together is **not checked yet** (see the `permission` skill when building).

## Where it lives

A tab in `agTest/admin` (step 5b names it), built with the `tab-routed-page` skill: `layout.tsx` is the only caller of `useAgTestAdminDeps()`, sub-route pages are thin, and the outermost element of each page sets up scrolling. The tab components live in agTest. Anything reusable by another deck set (the card preview, the answer editors) is written so it knows nothing about agTest, and is moved into `studyDecks` if a second consumer appears.

## Screen (proposed)

Two panes.

- **Left: decks.** A list with a card count per deck, "New deck", and editing of title and description. Delete shows the assessment counts before it confirms.
- **Right: the selected deck's cards**, in `sortOrder`: prompt preview, an answer format badge and a picture thumbnail, with a tag filter. Selecting a card, or "New card", opens the editor.

### Card editor

| Part | Behaviour |
|---|---|
| Prompt | Text field with a counter. The prompt works in either direction: for a list it is the list's name |
| Answer | A format switch. `text` is a textarea. `points` and `steps` are list editors (add, remove, move up and down), and `steps` shows numbers. Switching format converts what is there (text to lines, lines to text) instead of clearing it |
| Note, tags | A note field, and a tag input with a count against `CARD_TAG_MAX_COUNT` |
| Picture | Paste with Ctrl+V while the editor is open, or choose a file. The paste listener is enabled only while an editor is open |
| Crop | A box drawn over the picture, kept as fractions (0 to 1) of the original, so it survives resizing. Built after the rest works |
| Preview | Front and back, with an answer-first toggle. Written so step 7's study screen can reuse it |

### Saving (proposed)

- Explicit **Save**, with an unsaved-changes guard (see the `entity-file-menu` skill if it fits a card editor; decide when building).
- **Save and add another** keeps the format and tags, because a deck author enters many similar cards in a row.
- **Order on save:** store the queued picture, then save the card with its `imageKey`. If the card save fails, a retry repeats both safely (same `imageKey`, insert-only create). A picture is stored at Save, not at paste time, so a discarded card leaves nothing behind.
- **Copy to another deck** makes a new card with a new key. That is the only way to move one.

## Gaps in the built modules that this UX meets

1. **Replacing a card's picture leaves an orphan.** The orphan sweep runs only when a card or deck is deleted. Proposed fix: `studyCards.save` sweeps the old picture when no other card shows it, through the existing engine. This is a module change, not a UI change.
2. **No reorder op.** `sortOrder` is per card, so moving one card is two saves. Proposed: up and down buttons only, no drag, until it hurts.
3. **No crop component.** See above.
4. **Untried code.** `studyDecks` and `studyCards` have never been called by hand. Expect step 4 to find bugs in them, and say so when it does.

## Decisions

Each is **proposed** until the user answers.

| # | Question | Proposed |
|---|---|---|
| 1 | Scope of step 3 | Manual authoring only. AI generation is planned separately later |
| 2 | Reordering | Up and down buttons only. No `reorder` op yet |
| 3 | A replaced picture | `save` sweeps it |
| 4 | Picture sources | Paste and file choice only. Cropping a box from a stored PDF page is a later source |
| 5 | Deck metadata | `title` and `description` only |
| 6 | `/storedImage` and `/storedPDF` test pages | Decide when the admin area exists; both are already on the cleanup list |

## Suggested build order for step 4

Each piece is tried by hand before the next.

1. The `agTest/admin` layout and the deck list (create, rename, delete with the assessment).
2. The card list and a card editor with the `text` answer only.
3. `points` and `steps` editors, tags, the note, and the preview.
4. Pictures: paste, store on save, show the thumbnail.
5. The save sweep for a replaced picture (gap 1), if confirmed.
6. Crop, last, because nothing else depends on it.