# Claude card-writing plan: piece 4, the conversation slice, select and thunk

What piece 4 built, and what it settled. It is the conversation as store state, saved to `claudeSession`, with a deliberately thin screen. Tools and proposals are pieces 5 and 6.

> **Agents:** read `00_claudePlan.md` first. Open questions are in `01_openQuestions.md`.

## Decisions (the user confirmed the assistant's recommendations, 2026-12-07)

| # | Decision |
|---|---|
| 11 | **No notice after an hour of silence.** The next prompt pays one rewrite (about $0.19 for an 18 page chapter) and an active session keeps the cache alive. |
| 20 | **A proposal is identified by its `tool_use` id plus its position within that call.** Accepting or rejecting is blocked while a prompt is pending, so a decision never refers to a turn that is then trimmed. The proposal slice is built in piece 5 or 6. |
| 23 | **The fixed prompt text is saved on every turn**, as `askAway` does. No change to `claudeSession`. Revisit in piece 5 if the instructions grow toward `MAX_SYSTEM_CHARS` (8,000). |

## What was built

- **`buildChatTurn`** in `src/app/anthropic/anthropicLogic.ts`: the `ChatTurn` assembly (stats, notice) that `useAnthropicChat` and `askAwayThunks` each wrote out, now shared by them and the new thunk. The loop result is typed by the fields it uses, so the file does not import the tool loop.
- **Slice** `learn/admin/claude/claudeCardsSlice.ts` (registered as `claudeCards` in `src/store/reducers/index.ts`): `sessionId`, `target` (deck and section), `turns`, `queuedReferences`, `pendingText`. It is in the store, not component state, so the manager can leave for the deck screen and come back to the same conversation. One conversation at a time, as in `askAway`.
- **Select** `claudeCardsSelect.ts`: the state, `totals`, `contextTokens` and `heldPageReferences`. The last is the PDF panel's source: `collectPageReferences` reads the page references from the **kept** turns, so a trimmed turn takes its references with it (question 21).
- **Thunk** `claudeCardsThunks.ts`, `sendClaudeCardsPrompt`: a plain thunk like `askAway`'s (a prompt outlasts navigation, and the chat shows its own waiting state). It mints the `sessionId`, builds the prompt from the queued references and the text, runs `runToolLoop` through `sendViaClaudeCardsApi` with no tools, finishes the turn, and saves it in the background with `kind: "studyCards"` and `showLoading: false`. A turn with no reply hands its references back to the queue (`requeuedReferences`), because such a turn is never resent.
- **Hook** `useClaudeCards.ts`: actions only.
- **Constants**: model Sonnet 5.5 (provisional), cache 1 hour, the session kind, and a neutral system prompt until piece 5 writes the card-writing instructions.
- **Screen** `/learn/admin/claude` (`ClaudeCardsWorkspace`): `AttachPagesPanel` (reads and writes the queue through the store), the shared chat components, and, until 2026-12-07, a `HeldPagesPanel` and a deck and section picker. Both are gone: see the end of this file. It is in no nav menu. It replaced the measurement page.

## Not built, on purpose

- **No tools and no proposals.** The target is chosen but not used yet: it is where accepted cards will be saved.
- **How card writing joins the deck screen** (`01_openQuestions.md` 25). The screen is thin and assumes nothing.
- **No recall of a saved conversation** (question 19, piece 7).
- **The measurement table is gone**, with `CallMeasurement` and the per-call timing display. The route still returns `measure` and logs one line per call.

## Deleted (`90_cleanupPhase.md`)

`useClaudeCardsMeasure.ts`, `ClaudeCardsMeasureWorkspace.tsx`, `MeasurementTable.tsx`, `buildCallMeasurements`, `estimateTokensPerPage`, `formatSeconds`, and the `MEASURE_*` constants.

## Tried (2026-12-07): works

The user tried piece 4 together with piece 5's step 1, and it works. The checklist was: open `/learn/admin/claude`, choose a deck and a section, attach a range, send a prompt, and check that the reply appears, that the held range shows in the right-hand panel, that a second prompt reads from the cache, that leaving for `/learn/admin` and coming back keeps the conversation, and that a `studyCards` session appears in `claudeSession`.

## Piece 5, step 1: tools, prompt and approval (built and tried 2026-12-07: works)

The design changed after piece 4, by decision of the user, and this supersedes plan decisions 9 and 13 and question 20.

**Claude is in control of the cards until the manager approves.** There is no removing, accepting or editing of single cards in the app. The manager asks in the chat ("drop card 6, and make the terms all caps") and Claude delivers the whole list again. A typo is fixed in the normal deck editor after approval.

- **`proposeStudyCards`** (`claudeCardsTools.ts`, `_tools/proposeCardsLogic.ts`): `cards: [{ prompt, answer, sourcePage }]`, the answer in exactly the server's `CardAnswer` shape (`cardAnswerSchema`, now exported). Every call is the complete list and replaces the earlier one. A `sourcePage` that is not a page Claude holds is refused with one error naming every bad card, so nothing is delivered and Claude corrects it (this is where a printed-versus-PDF page mix-up is caught). The result echoes a numbered list, so "card 6" means the same to the manager and to Claude. The code writes the card's note ("<file>, PDF page N"), so Claude cannot misquote it.
- **`showPages`** (`_tools/showPagesLogic.ts`): `firstPage`, `lastPage` of the conversation's PDF, which is the first one it was given pages of (so Claude never names a PDF key, and a page number is never ambiguous). It checks the range against the PDF's page count and the 100-page limit, and attaches a page reference through the piece 2 mechanism. Pages already held are not repeated.
- **No tool dispatches.** The proposal is not stored. `findLatestProposal` reads it from the kept turns (the latest `proposeStudyCards` call that was not an error), so a trimmed turn takes its proposal with it and a recalled conversation could rebuild it. The slice holds only what the conversation cannot say: `approvedToolUseId`, the approval plan and the unannounced approval.
- **The prompt** (`claudeCardsPrompt.ts`, fixed in code, about 6,000 characters after the 2026-12-08 card-style rules; the cap is `MAX_SYSTEM_CHARS`, 8,000): PDF page numbers versus printed numbers and how to find the offset; when to open pages (before writing any card, never from a table of contents entry, the whole chapter range in one call, a page or two beyond each end if unsure); card rules (short-phrase answers, terms as fill-in-the-blank or "Which...?", list cards, objectives and terms by default); revising. Alternatives to one global prompt are in plan decision 14. It is the first thing to judge by trying it.
- **Approve** (`approveClaudeCardsProposal`): saves the cards one at a time, in Claude's order, into the chosen section. The keys and the first position are decided once and kept in the slice, so a failure part way leaves the saved cards saved, and pressing Approve again repeats the same saves (the ones that went through change nothing). Only when every card is saved is the delivery marked approved. The next prompt then starts with a short note from the app ("the manager approved your last list, and N cards were saved to the section X") so Claude does not propose them again. The note is carried only by a turn that got a reply. It shows in the user's bubble, which is deliberate: the manager sees what Claude was told. Approving and sending are both off while the other is running.
- **Screen:** the right panel was built as tabs, PDF and Proposed cards, and is now just the Proposed cards (see "Changed after step 1 was tried" below): read only, a numbered prompt, the answer, the source page, and one Approve button. The chat shows tool calls as one line (`ToolDisplay`).
- **Output size:** `CLAUDE_CARDS_MAX_TOKENS` is 16,384, because a long list is a long tool call and thinking counts toward the limit. The route accepts it (server cap 24,000, and the call has a timeout).

### Tried

The user tried this and it works. The checklist was: attach pages 1 to 10, ask for the table of contents, then "Propose cards for chapter 1". Check: Claude opens the right pages (watch the offset), the Proposed cards tab fills in with numbered cards, "drop card 3" gives the whole list again without card 3, Approve saves them in order into the section (see the deck screen), and the next prompt carries the note. Then look at the cards' quality, which decides the model (plan decision 11).

### Step 2 (layout): decided, then mostly dropped

It was to be the resizable divider, zoom and fit, viewer state in the slice, and the launch button (`01_openQuestions.md` 25). Only the launch button was built. The rest went with the PDF tab (below).

### Changed after step 1 was tried (2026-12-07)

The user tried step 1 and it works. Then:

- **The PDF tab is gone**, with `HeldPagesPanel`, the tabs and the resizable divider (not built). Reading a PDF is out of scope, and each card's note names its source page. The right panel is just the Proposed cards.
- **The launch button** (`learn/admin/_components/WriteCardsWithClaudeButton.tsx`, in `CardList`'s header) opens `/learn/admin/claude` for that section and carries the deck and section in the store (`launched`). The deck and section pickers are gone (`CardTargetPicker`). The same section resumes the open conversation. Another section asks first (`planClaudeLaunch`), because its unapproved proposal would be lost, and cannot replace one while a prompt or an approval runs. The button is disabled, not hidden, without `claudeRequests.write`, `storedPdf.read` and `studyCards.write`. Visited directly with no section, the screen says where to start.
- **Not tried:** the launch button and the screen after it. Try it with the list in `00_claudePlan.md` Status.

### Piece 5, step 3: `readSectionCards` (built 2026-12-07, not tried)

Found by the user asking Claude "can you read the cards already created?": it could only see cards it had proposed in the conversation, so it could not avoid duplicating the deck.

- **`readSectionCards`** (`claudeCardsTools.ts`, `_tools/sectionCardsLogic.ts`): no input. Returns the section's saved cards (the conversation's target), numbered in learning order, each with prompt, answer (by format) and source note. It says plainly that these are saved cards, not the proposal, and that their numbers are not the proposal's numbers.
- **Loading:** the tool dispatches `getStudyCardsByDeck` for the target deck when called. The thunk skips a deck that is already loaded, so a repeat call costs nothing. A failed load, a missing section or no target is a tool error, never an empty result, so Claude cannot take a failed load for "no cards" and propose duplicates. Cards saved by Approve are in the store already, so a later call sees them.
- **Size:** `READ_SECTION_CARDS_MAX_CHARS` (24,000, about 6,000 tokens) cuts the result on a whole card and states how many were left out, because the result stays in the history and is sent on every later call. The prompt tells Claude not to treat topics missing from a cut list as uncovered.
- **Prompt:** a new "Existing cards" section: call the tool before a first list and when asked, never repeat or reword a saved card, say what was left out. The prompt grew by about 900 characters, still well under `MAX_SYSTEM_CHARS`. The change costs one cache rewrite.
- **Chat:** one line, "Read the section's saved cards"; the successful result is hidden (`QUIET_RESULT_TOOL_NAMES`).
- **`createClaudeCardsTools`** now takes `dispatch` as well as `getState`.
- **Only the target section is read.** Cards in the deck's other sections are not visible to Claude. Add an optional section input if cross-section duplicates matter.
- **To try:** open the screen from a section that has cards, attach pages, ask "can you read the cards already created?", then "propose cards for chapter 1" and check that nothing already saved is repeated.

### Piece 5, step 4: card pictures, trial part (built 2026-12-07, not tried)

Decided with the user: a card's `image` is on the prompt side and is only a pointer to a `storedImage` document. The use is identification ("what is in the picture"). **Claude is told what the field does and never when to use it**, so the trial shows what it does unprompted.

- **A picture is a place, not an image.** `proposeStudyCards` cards take an optional `picture: { page, x, y, width, height }`: a PDF page Claude holds and a box in fractions of the page from the top left, the same convention as `CardImageCrop`. Claude never sees or mints an `imageKey`, and nothing is stored by a proposal. Anthropic's own rendering of a page never reaches our code, so the app has to render the region itself from the stored page.
- **Validation** (`_tools/pictureLogic.ts`, pure): the page must be held, the box must stay on the page and be at least `CROP_MIN_FRACTION`. Problems join the existing one-error-per-call message, so nothing is delivered and Claude corrects it. The result echo says "with a picture from PDF page N". A saved call is read leniently (`readSavedPicture`), so conversations from before pictures still load.
- **Prompt:** a short "Pictures" section with mechanics only: shown with the prompt, so the prompt text must not describe the picture and the box must not include an answer-revealing caption. It also says pictures are preview-only for now. There is no guidance on when a picture is worth having.
- **Preview:** each card in the Proposals panel shows its box (`PictureRegionPreview`: the stored page drawn wide enough that the box fills 400 px, clipped to it, from the page cache) or "No picture". `StoredPdfPageCanvas` gained `widthPx` and `isPlain` (no border, no text layer) for this. The page is capped at 1,400 px wide, so a very small box previews smaller than 400 px.
- **Not built (the second part):** Approve still saves every card with `image: null` and says so in the panel. Still to do: mint `imageKeys` in `ApprovalPlan`, render the region at its own resolution (the pdf.js viewport offset, with a small padding), `squeezeToFit`, `storedImage.create`, then save the card with `image: { imageKey, crop: null }`. Needs `storedImage.write`. `readSectionCards` already marks saved cards that have a picture.
- **To try:** on a real chapter, ask for cards with no mention of pictures and see whether Claude proposes any; then ask for identification cards and check the boxes in the panel (tight? caption left out? right page?). Ask Claude to adjust a box in the chat. The accuracy of its boxes decides whether the second part is worth building as planned or needs Claude to see the cut-out first.