# Deck creation UX (step 3)

> **Agents:** read this only when planning or building step 3 or 4 (creating a deck, its sections and its cards). Read `00_overview.md` and `01_dataRequirements.md` ("studySections", "studyCards") first.
> **Status: proposed, rewritten around sections.** Scope and structure are settled with the user. The screen details marked *proposed* or listed under "Open decisions" are recommendations the user has not confirmed. Nothing here is built.

## The end goal, and where this step sits

The workflow the user wants, end to end:

1. Create an empty deck.
2. Create cards by hand.
3. Or have AI assist with card creation.
4. For the AI path, the study material is PDFs with chapters, and a chapter has learning objectives and vocabulary words. The user does not yet know whether that workflow belongs to the study domain or to agTest, so it is **abstracted**: a deck is all the chapters of a book, or all the skills of a job description, and each chapter or skill is a **section**.

**This step plans manual authoring only:** decks, sections and cards, with pictures. It wires up a flow that works with or without AI in the loop. **The AI path is a separate, later planning step**, and this one leaves it a slot:

- The AI will write cards through the same `studyCards.save` gate (`parseCardAnswer`), into a section. A chapter maps to a section and an objective to a card.
- The prompt and the Anthropic tool belong in agTest. A new-hire track would bring its own prompt and reuse the same study modules.
- An optional source pointer on a section (`pdfKey`, page range, box) is **not decided**. An optional field needs no migration, so it waits for that step.
- Whether AI-made cards wait for review is a card-level question (a deck has no draft state). That step answers it.

## The structure this screen edits (settled)

```
deck -> sections (ordered) -> cards (ordered)
```

- Every card is in exactly one section, and zero sections is a legal state for a deck. A manager who ignores sections keeps everything in one. **A learner never sees the section concept.**
- Ordering is `sortOrder` on sections (within a deck) and on cards (within a section). Each has a bulk `reorder` op that takes the complete key list, and refuses a list that does not match what is stored.
- A card may move to another section of its own deck by saving a different `sectionKey`. Moving it to another deck is a copy.
- Deleting a section deletes its cards, with their reviews and the pictures nothing else shows. The last section of a deck may be deleted (a new edition of the study material means re-creating sections).
- Sections use the `studyDecks.read|write|delete` capabilities. Cards use `studyCards.*`, and reordering cards needs `studyCards.write`. Pictures need `storedImage.read|write`. None is in a bundle yet.

## What the built modules give the screen

- `useStudyDecks()` (loads every deck, returns `saveDeck`), `useStudySections(deckKeys)` (returns `saveSection`, `reorderSections`) and `useStudyCards(deckKeys)` (returns `saveCard`, `reorderCards`). Saves use `force: true`, and an unchanged save writes nothing.
- Removal hooks for all three (`useStudyDeckRemoval`, `useStudySectionRemoval`, `useStudyCardRemoval`): start, then confirm or cancel. The dialog reads `removalReview` from the slice.
- Keys (`deckKey`, `sectionKey`, `cardKey`, `imageKey`) are minted client-side with `crypto.randomUUID()` when the thing is first made.
- Selectors: `studySectionSelect.docsByDeckKey` and `studyCardSelect.docsBySectionKey` (each in `sortOrder`, absent means `?? []`). `orderCardsForStudy` is the learner order and is not needed by this screen.
- A card is `prompt`, `answer` (`text`, `points` or `steps`), `note`, `tags` and `image: { imageKey, crop } | null`. Limits are in `studyCardConst.ts`, `studySectionConst.ts` and `studyDeckConst.ts`: the screen shows counters from those constants and never copies a number.
- Pasting a picture only queues it in memory (`usePastedImage`, `usePasteCapture`). Nothing is stored until `storeImage`, which is insert-only, so a retry is safe.
- `StoredImage` renders the whole picture from loaded metadata. **It has no crop support**, so a crop needs a new component.

## Where it lives

A tab in `agTest/admin` (step 5b names it), built with the `tab-routed-page` skill: `layout.tsx` is the only caller of `useAgTestAdminDeps()`, sub-route pages are thin, and the outermost element of each page sets up scrolling.

`GatedPanel` takes **one** requirement, so the tab nests two: `studyDecks.read` around the whole tab, and `studyCards.read` around the card parts. Controls use `allows(can.x.write)` (Save, Add, Reorder) and `allows(can.x.delete)` (Delete) and are disabled, not hidden. Picture controls check `storedImage.write`.

The pieces that know nothing about agTest (the card editor, the answer editors, the card preview) are written as generic components, so a second deck set or step 7's study screen can reuse them. *Open: whether they should live in `studyDecks` from the start (see "Open decisions").*
## Screen (proposed)

Three levels, shown as one screen. The manager is aware of sections. The learner never is.

- **Decks (left).** A list with a card count, "New deck", and editing of title and description. Delete shows the assessment counts (sections, cards, assignments, reviews) before it confirms.
- **Sections (middle, for the selected deck).** An ordered list with a card count each. Up and down buttons call `reorderSections`. "Add section", rename, and delete with the warning below.
  - **A deck with no sections shows "Add section"**, never an error. This is the state after a failed second call at deck creation.
  - **A new deck saves the deck, then a first section**, named after the deck by default. Two calls, because the deck `save` op must not import its child. A manager who ignores sections never needs to look at them.
- **Cards (right, for the selected section).** An ordered list: prompt preview, an answer format badge, a picture thumbnail. Up and down buttons call `reorderCards`. A tag filter. Selecting a card, or "New card", opens the editor.

### Section delete warning

`assessRemove` returns counts of what goes with the section: its cards, their reviews and the pictures nothing else shows. The dialog states them in plain words, and says that it **erases every learner's progress on those cards**. The delete is checked again on the server. For a deck's last section the dialog adds that the deck will have none. The way to keep progress across a new edition of the study material is to edit cards in place and move them between sections, and the dialog says so.

### Card editor

| Part | Behaviour |
|---|---|
| Section | A picker of the deck's sections. Saving a different one moves the card. A new card starts in the selected section, and in the last position |
| Prompt | Text field with a counter. The prompt works in either direction: for a list it is the list's name |
| Answer | A format switch. `text` is a textarea. `points` and `steps` are list editors (add, remove, move up and down), and `steps` shows numbers. Switching format converts what is there (text to lines, lines to text) instead of clearing it |
| Note, tags | A note field, and a tag input with a count against `CARD_TAG_MAX_COUNT` |
| Picture | Paste with Ctrl+V while the editor is open, or choose a file. The paste listener is enabled only while an editor is open |
| Crop | A box drawn over the picture, kept as fractions (0 to 1) of the original, so it survives resizing. Built after the rest works |
| Preview | Front and back, with an answer-first toggle. Written so step 7's study screen can reuse it |

### Saving (proposed)

- Explicit **Save**, with an unsaved-changes guard on closing or switching card. The `entity-file-menu` skill is for named, draft-based entities (File, Open, Save As), which a card is not, so only its **dirty-check idea** applies: compare the draft with the saved card field by field, as `isSameCardContent` does. Use the shared `UnsavedChangesDialog` if it fits, and do not use `EntityFileControls`.
- **Save and add another** keeps the section, format and tags, because a deck author enters many similar cards in a row.
- **Order on save:** store the queued picture, then save the card with its `imageKey`. If the card save fails, a retry repeats both safely (same `imageKey`, insert-only create). A picture is stored at Save, not at paste time, so a discarded card leaves nothing behind.
- **Copy to another deck** makes a new card, with a new key, in a section the author picks there. A move within a deck is just a different section on the same card.

### Ordering (settled mechanism, proposed controls)

- Up and down buttons only, each sending the **complete** new key list to `reorder`. Drag and drop is optional later and would call the same op.
- A refused reorder means the list on screen is out of date. The message says to reload, and the screen reloads that deck's sections or cards with `force`.
- A new section or card takes the next free `sortOrder` (one more than the largest in its list, or 0).

## Gaps in the built modules that this UX meets

1. **Replacing a card's picture leaves an orphan.** The orphan sweep runs only when a card or deck is deleted. Proposed fix: `studyCards.save` sweeps the old picture when no other card shows it, through the existing engine. This is a module change, not a UI change.
2. **No crop component.** See above.
3. **Untried code.** `studyDecks`, `studySections` and `studyCards` have never been called by hand, and none of the new section logic has a test. Expect step 4 to find bugs in them, and say so when it does.
4. **Concurrent saves.** `save` trusts the client's `sortOrder`, so two screens adding at once can produce a tie. Ties sort stably and the next `reorder` renumbers them, so this is accepted for now.
5. **Capabilities in no bundle.** A manager bundle needs `studyDecks.*`, `studyCards.*` and `storedImage.read|write` before anyone but a superuser can use this screen.

## Open decisions

Each is **proposed** until the user answers. The scope questions from the earlier draft are closed (manual authoring first, AI as a later step, sections, bulk `reorder`).

| # | Question | Proposed |
|---|---|---|
| 1 | A replaced picture | `save` sweeps it |
| 2 | Picture sources | Paste and file choice only. Cropping a box from a stored PDF page is a later source |
| 3 | Deck metadata | `title` and `description` only |
| 4 | A new deck's first section | Created by the screen with the deck's title, so a manager who ignores sections never sees one |
| 5 | Where the reusable pieces (card editor, answer editors, card preview) live | In `agTest` first, moved to `studyDecks` when a second consumer appears. The alternative is to write them in `studyDecks` now |
| 6 | Reordering controls | Up and down buttons now, drag later |
| 7 | `/storedImage` and `/storedPDF` test pages | Decide when the admin area exists; both are already on the cleanup list |

## Suggested build order for step 4

Each piece is tried by hand before the next. Because nothing built so far has been called, the first pieces also try the modules.

1. The `agTest/admin` layout, the nested gates, and the deck list (create with its first section, rename, delete with the assessment).
2. The section list: add, rename, reorder, delete with the warning.
3. The card list and a card editor with the `text` answer only, in the selected section, with card reorder.
4. `points` and `steps` editors, tags, the note, the section picker (a move), and the preview.
5. Pictures: paste, store on save, show the thumbnail.
6. The save sweep for a replaced picture (gap 1), if confirmed.
7. Crop, last, because nothing else depends on it.

After step 4, the AI path gets its own planning file.