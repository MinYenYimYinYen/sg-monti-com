# Claude card-writing plan (step 8)

A manager makes a deck's cards by talking to Claude about a stored PDF. This is a **high-elevation plan**: it only has to be one we are confident will work. Each piece below gets its details settled, in its own numbered file in this folder, just before it is built.

> **Agents:** read `../00_overview.md` first, then this file. Read `01_openQuestions.md` before building a piece, because it says which unanswered question that piece must settle. Read `02_findings.md` before pieces 1, 2, 4 and 6: it names the existing code those pieces change and the state and rendering problems they meet. Read `src/app/anthropic/anthropic.readme.md` before touching the anthropic module. Before ending a conversation, update "Status" below.

## Goal

A manager picks a deck, a section (the chapter) and a stored PDF, then talks to Claude. The PDFs tried first have a chapter structure, and each chapter has learning objectives and vocabulary ("terms to know"). The conversation looks like this:

- Manager: chapter 1 starts on page 6, the objectives are on page 6, the terms are on page 7. We need cards that cover them.
- Claude shows those pages (a tool call), reads them, finds the matching content in the chapter, and proposes cards (a tool call).
- The manager sees the proposals in a panel. Clicking one shows its source page in the PDF panel. The manager checks each one, accepts or rejects it, and may ask for more ("is there anything important in this chapter that the objectives and terms do not mention?") and get a new round of proposals.

The semantics of objectives and terms are decided in the instructions we give Claude (piece 5): an objective becomes one or more cards, and a term becomes a card with the term on one side and its definition on the other. A card is just a card once saved, whatever made it (`01_dataRequirements.md`, "studyCards").

## Settled decisions

| # | Decision |
|---|---|
| 1 | **A conversation replaces the "draw a box" idea** in `00_overview.md` and `01_dataRequirements.md` ("Downstream"). The **chapter page range lives in the conversation only**: the manager says it, Claude calls a tool, nothing is stored on the section. |
| 2 | **Claude acts on state through tools**, run in the browser as in `askAway`: `showPages` (attaches a page range of the conversation's PDF to the conversation, and the PDF panel can then show it) and `proposeStudyCards` (delivers the complete list of cards). **Built 2026-12-07** (`03_conversationSliceAndThunk.md`). There is no revise or withdraw tool: a revision is a new delivery of the whole list. A list-existing-cards tool is still possible later. |
| 3 | **Pages are never joined.** The server sends one `document` block per stored page, each titled with its real PDF page number, so Claude can cite exact pages. A chapter is 20 to 40 pages. Slowness is acceptable. We may raise our own limits (`MAX_DOCUMENT_BYTES`, `MAX_DOCUMENTS_PER_REQUEST`). We may not exceed Vercel's limits. |
| 4 | **Chunking is the fallback, not the plan.** If a range does not fit in one request, send it as several prompts. Hard-coded instruction text tells Claude that is happening, to answer only "ok" and wait, and that the final one says "last one". Preferred mechanics: the server writes the "ok" assistant replies into the history itself, so no model call is spent on them. |
| 5 | **Bytes never reach the browser.** Pages go Mongo to server function to Anthropic. The browser holds only a small page-reference block (`pdfKey`, first page, last page) in the conversation. Vercel's 4.5 MB request-body limit therefore does not apply. `maxDuration` and function memory do. The earlier statement that "documents are never sent" was true only of the browser route `/anthropic/api`, which keeps rejecting them. |
| 6 | **Prompt caching, 1 hour TTL, opt-in per request.** Without it every call re-bills the whole chapter at full price. See "Caching" below and `01_openQuestions.md`. |
| 7 | **Where code goes.** Refactors to how Claude is called belong in `src/app/anthropic/`. The feature goes in `src/app/learn/admin/claude/` (hooks, components, a conversation slice and select, thunks, tools, route). Planning docs stay in `src/app/agTest/planning/claudePlan/`. |
| 8 | **Source page goes in the card's `note`**, with the file name (for example "Pest Control Handbook, PDF page 12"). Cards still do not reference PDFs by key. |
| 9 | **Superseded 2026-12-07 (see `03_conversationSliceAndThunk.md`).** ~~Proposals are session state in a slice, accepted or rejected one at a time.~~ **Claude is in control of the cards until the manager approves.** There is no removing, accepting or editing of single cards in the app: the manager asks Claude in the chat and it delivers the whole list again. A proposal is the latest `proposeStudyCards` call in the kept turns. One Approve saves the whole list into the chosen section, as ordinary cards with the source page in the note. |
| 10 | **The conversation is saved in `claudeSession`** with `kind: "studyCards"`. Proposals are not stored with it (decision 13). |
| 11 | **Model: probably Sonnet, probably with the 1M context window.** To be discussed before piece 3. Checked 2026-12-05: the 1M window is on by default for Sonnet 5.5 with no beta header, and Sonnet 5.5 has no price step (only Haiku 5.5 steps up above 100,000 tokens). See `01_openQuestions.md`, "Answered". |
| 12 | **A skill and conventions for the anthropic feature.** This is the third consumer (the `/anthropic` test page, `askAway`, old `study`), so we distill what worked and what did not, write conventions, and write a project skill, so the fourth does not differ again. Piece 0 only **describes** what the three do (`02_findings.md`). What becomes a convention is discussed in piece 8. |
| 13 | **Proposals are not stored** (settled 2026-12-05). **Changed 2026-12-07:** they are now *read* from the saved `proposeStudyCards` calls (`findLatestProposal`), which is safe because the manager can no longer change a proposal, only Claude can. The reason in `02_findings.md` (a proposal could be accepted, edited or rejected with no trace in the history) no longer applies. What the history still does not record is **approval**, so a recalled conversation could show cards that were already saved. Settle that in piece 7, when recall is built. |
| 14 | **The card-writing instructions are fixed in code**, with no editable template in settings (settled 2026-12-05). The prefix stays identical for caching. |
| 15 | **No PDF reader in the card screen** (2026-12-07, the user). Reading a PDF is out of scope, and each card's note names its source page, so the screen is the chat and the proposed cards only. The page offset between a book's printed numbers and the PDF's is Claude's job to work out (the prompt says how), and the manager can state it in a message. A conversation is about one PDF: the first one pages were attached from. |
| 16 | **The card screen is opened from a section** (2026-12-07, the user). A "Write cards with Claude" button above a section's cards carries the deck and section in the store. There are no deck or section pickers on the screen. |

## How it works

- **The API is stateless.** Claude remembers nothing between calls, so every call carries the whole conversation. Our conversation lives in the conversation slice and in `claudeSession`. There is nothing to keep alive on Anthropic's side.
- **Page references.** A `showPages` call leaves a reference block in the conversation. The feature's server route expands each reference into per-page `document` blocks on every model call (`expandPageReferences`), using a resolver passed in by the feature, so the anthropic module never imports `storedPDF`. **No separate "current references" state is needed:** the history is resent whole on every call, so a page opened mid-turn is already in it on the next call of the same turn. Because references live in the turn's replies, `trimToLastCompleteReply` drops them with a trimmed turn, which settles question 21 (the PDF panel reads its references from the kept turns, as `collectMarkedTopicKeys` does for topics). A page already sent earlier is not sent twice.
- **Where the pages go in the history.** A tool result is a string, so it cannot carry a picture. The loop appends the attachment to the same user message, after the `tool_result`. The history stays append-only, which is what keeps the cached prefix valid.
- **Caching.** The prefix (system prompt, tools, earlier messages, the page documents) must be byte-identical from call to call, in the same order. Anything that varies before the breakpoint, such as a timestamp in the system prompt, turns every read into a new write. The saving is in what Anthropic processes and bills, not in what we upload: the server still rereads the pages from Mongo and sends them on each call. At the 1-hour setting a write costs more than a 5-minute write, and a read is much cheaper than plain input. The hour restarts every time the prefix is reused. After a longer gap nothing breaks: the next prompt pays one rewrite. Price figures were checked against Anthropic's pages on 2026-12-05 (see `01_openQuestions.md`, "Answered"). **One risk found:** the API looks back only 20 blocks from the cache point for an earlier write, and each page `document` counts as a block, so a `showPages` of 20 to 40 pages can make the next request miss the cache. Block-level breakpoints are the fix (question 24).
- **Capabilities.** The route needs `claudeRequests.write` and `storedPdf.read`. Settle the exact gate with the `permission` skill in piece 3.
- **Proposals and audit.** Every `proposeStudyCards` call is in the saved replies as a `tool_use` block, and the latest successful one is the proposal on screen (`findLatestProposal`), so a trimmed turn takes its proposal with it. This changed on 2026-12-07 (decisions 9 and 13): the manager no longer edits, accepts or rejects single cards, so there is nothing the history fails to record except **approval**, which the slice keeps (`approvedToolUseId`).

## Impact of the refactors on existing consumers

Consumers today: the `/anthropic` test page (`useAnthropicChat`), `askAway` (`askAwayThunks`, `askAwayTools`, `askAwaySelect`), old `study` (`generateChunkServer`, `submitCardsTool`, `studyRequestSchema`), and `claudeSession` (`claudeSessionSchema`, the usage and chat components). Nothing under `src/__tests__` covers the anthropic module, so a break would not be caught by a test.

| Change | Affects | Effect |
|---|---|---|
| Caching as an opt-in request option, default off | all | None until a consumer opts in. `askAway` could opt in later, as its own decision. |
| Optional cache fields on usage | `sumUsage`, `computeCallCost`, `buildTurnStats`, `contextTokens`, the stats schema in `claudeSessionSchema` | With caching, input tokens exclude cached ones, so cost, context size and the Haiku 100k price-step check must add all three kinds. With the fields absent, results are identical. **Built in piece 1:** `buildTurnStats` now reports the whole prompt as `inputTokens` (identical to before when caching is off) and adds `cacheReadTokens` and `cacheWriteTokens`. |
| Higher document limits and a total-bytes check | old `study` only | It only loosens. |
| A page-reference block type | `chatMessageSchema`, `claudeSession` | `/anthropic/api` keeps the base schema and still rejects it. A saved `studyCards` turn needs a schema that allows it. |
| Tools may return text plus attachments | `runToolLoop`, `defineTool` | Backward compatible: a tool returning a string behaves as before. |
| Move the duplicated turn assembly (`buildTurnStats`, `buildTurnNotice`, the turn object) into the anthropic module | `useAnthropicChat`, `askAwayThunks` | Small mechanical edit. About 25 lines are duplicated today. |

Because only `study` ever sent a document, and it keeps working unchanged, existing modules are safe as long as every new option defaults to the old behavior.

## Build order

Each piece is tried by hand before the next. Details are settled in a numbered file in this folder before the piece is built.

0. **Describe the existing consumers** (reading and a document only). **Done 2026-12-05:** `02_findings.md` describes what the three consumers do, what is worth keeping and what will not carry over. It does not decide conventions. Those, and the skill, are discussed in piece 8.
1. **Anthropic: caching and usage.** Opt-in option, cache fields in usage, pricing and the context-size figure. Tried on the `/anthropic` test page by checking that the second prompt reads from the cache. **Built 2026-12-05 and tried by the user: works.** `cacheTtl` on `SendMessageParams` (top-level `cache_control`, in the browser schema too), cache fields on `TokenUsage` and `TurnStats`, `anthropicUsage.ts` (`totalInputTokens`), per-model cache prices in `anthropicPricing.ts`, the stats schema in `claudeSessionSchema`, the stats line in `ChatMessageList`, the server log, and a caching select on the `/anthropic` page. Not built: block-level breakpoints (question 24, piece 2).
2. **Anthropic: documents.** Multi-document limits, a total-bytes cap, tool results with attachments, the reference block and its server-side expansion with an injected resolver. **Built 2026-12-05 and exercised by piece 3's route: works.** `PageReferenceBlock` and `ToolOutput` types, `anthropicDocuments.ts` (`expandPageReferences`, `groupIntoRuns`), `toSdkMessages` in `anthropicServer.ts` (turns `cacheBreakpoint` into `cache_control`, refuses an unexpanded reference), `MAX_DOCUMENTS_PER_REQUEST` 100 and `MAX_TOTAL_DOCUMENT_BYTES` 60 MB with the check, up to 3 document cache breakpoints (question 24), `chatMessageWithReferencesSchema` (used by `claudeSessionSchema`; `/anthropic/api` keeps the old schema), and `defineTool` and `runToolLoop` accepting `{ text, attachments }` after the `tool_result`. Attachments follow the `tool_result` rather than nesting inside it, although the SDK allows nesting, to keep `ToolResultBlock.content` a string for the chat and the saved-turn schema. **Not built, belongs to piece 3:** the resolver itself (`readPdfPages` in `storedPDF`, returning pages unjoined), and the route.
3. **Feature route and measurement page** in `learn/admin/claude/api`. Measure tokens per page, latency, cache write and read counts, and multi-document acceptance on a real chapter. Write the results into the plan. Decide the model and context window here. **Built 2026-12-05 and tried by the user on a real chapter: works.**
   - **Route** `learn/admin/claude/api/route.ts`: op `sendMessage`, `maxDuration` 300, `can.claudeRequests.write`, and `can.storedPdf.read` asserted only when the request holds a page reference. It validates with `parseSendMessageWithReferencesParams`, expands with `expandPageReferences` and `resolveStoredPdfPages`, runs `checkSendMessageParams` on the expanded request, calls `sendToAnthropic` with `timeoutMs` 240 s, and returns the reply plus a `measure` (document count, raw page bytes, read ms, Claude ms, total ms). It logs one line per call.
   - **`storedPDF`**: `readPdfPages` (pages unjoined), with `readPdfPageRange` now built on it.
   - **Measurement page** `/learn/admin/claude` (in no nav menu, inside the `learn/admin` layout): pick a stored PDF and a page range, queue it as a page reference, ask, and read a table with one row per model call (pages, page bytes, prompt tokens, cache read and written, about tokens per page, time reading, time in Claude, cost). It defaults to Sonnet 5.5 and a 1 hour cache. State is local, as on `/anthropic`.
   - **How to measure:** see "Measuring" below. Delete the page in piece 4 (`90_cleanupPhase.md`).
4. **Conversation slice, select and thunk**, saved to `claudeSession` with `kind: "studyCards"`, with a plain chat. **Built and tried 2026-12-07: works** (`03_conversationSliceAndThunk.md`). The PDF panel planned here was dropped (item 6).
5. **Tools and instructions.** **Step 1 built 2026-12-07, not yet tried:** `showPages`, `proposeStudyCards`, the fixed card-writing prompt (`claudeCardsPrompt.ts`), approval, and a read-only Proposed cards tab beside the PDF (see `03_conversationSliceAndThunk.md`). The pages are still attached with the Attach panel, unchanged. The answer is validated with the server's own schema.
6. **Screen and launch.** **Built 2026-12-07, not yet tried:** the "Write cards with Claude" button above a section's cards opens `/learn/admin/claude` with the deck and section carried in the store (no pickers). The screen is the chat on the left and the read-only Proposed cards on the right, at a fixed width. **Dropped by decision of the user:** the PDF tab and viewer (reading a PDF is out of scope, and each card's note names its source page), the resizable divider, zoom and fit.
7. **Tune on a real chapter:** the follow-up question about important material not in the objectives or terms, replaying a saved conversation, and the chunking fallback if one request is not enough.
8. **Finalize** the skill and conventions, add a row to the skills table in `AGENTS.md`, and any shared helper still duplicated.

## Measuring (piece 3)

Open `/learn/admin/claude` as a user who holds `claudeRequests.write`, `storedPdf.read` and `studyDecks.read` (a superuser does). Use a real chapter of the 454 page scan, and write the figures under "Results" below when done.

1. **Tokens per page and acceptance (questions 6, 7).** Attach 5 pages, ask "Which page numbers are here, and what is each about?", and note prompt tokens over pages. Repeat with about 20 and then 40 pages. Check that Claude names the PDF page numbers (the titles work) and that the request is accepted.
2. **Cache after a page attach (questions 8, 24).** On Sonnet with "Cache 1 hour": send a prompt with pages attached (expect a large "cache written"), then a plain follow-up with no new pages (expect a large "cache read"), then attach a second range and ask again (the earlier pages should be read and only the new ones written). A prompt that keeps writing and never reads is the lookback problem in question 24.
3. **Time (question 7).** Compare "Read pages" and "Claude" per call, first against later prompts. Note whether a 40 page call fits 300 seconds comfortably.
4. **Model (question 1).** Run the same chapter on Sonnet 5.5 and, to compare, Opus 5.5 and Haiku 5.5. Haiku steps up above 100,000 tokens, so watch the prompt size.

### Results

**Not recorded, by decision (2026-12-07).** The user ran the page on a real chapter (Sonnet 5.5, 1 hour cache, 18 then 30 pages) and judged it: the cost is acceptable and the code works (pages are sent as documents, a later prompt reads the earlier ones from the cache, and the page count did not slow the call much). The figures were not written down. **Not tried:** a single attach of about 20 or more new pages after an earlier cached prompt (question 24's risky case), and the other models. If a later cache problem shows up after a large attach, that is the first place to look.

## Rules for this work

- Plan in pieces, not in detail early. Do not run `tsc` or the dev server; remind the user to run `npx tsc --noEmit` after piece 1 and 2, which change shared types.
- Follow `AGENTS.md` and its skills (`data-module`, `api-route`, `permission`, `ui-styling`).
- **Tests (the user's decision, 2026-12-07): none for now.** Check by running the page and seeing that it works. Do not offer to write tests at the end of a piece unless the user raises it. If tests are wanted later, read `src/__tests__/testing.readme.md` first. The pure helpers (pricing, usage sum, request checks, `expandPageReferences`) are the first candidates, since the module has none.

## Status

**Updated 2026-12-07, at the end of the piece 4 and 5 session. Next conversation: the user has more to do on the card screen, so start by asking what.**

**Done and tried by the user, working:** pieces 0 to 3 (describing the consumers; prompt caching; page references and tool attachments; the route), **piece 4** (the conversation in the store, saved to `claudeSession` with `kind: "studyCards"`) and **piece 5** (the tools `showPages` and `proposeStudyCards`, the fixed prompt, read-only Proposed cards, Approve, and the note that tells Claude cards were saved). The details of 4 and 5 are in `03_conversationSliceAndThunk.md`. Model: Sonnet 5.5, provisionally (it worked and is affordable). Card quality decides it and is judged in piece 7.

**Built and NOT tried:** the "Write cards with Claude" button above a section's cards (`learn/admin/_components/WriteCardsWithClaudeButton.tsx`), and the screen after it, which now has no deck and section pickers and no PDF tab (decisions 15 and 16). Try it: open a deck, pick a section, press the button, and check that the screen opens for that section; go back and forward and see the conversation kept; open another section with a conversation going and see the question before it is cleared; open `/learn/admin/claude` by URL with nothing started and see the notice.

**Run `npx tsc --noEmit` first and paste the output.** It has not been run since the launch button, and the session changed shared code: `buildChatTurn` (`anthropicLogic.ts`, used by `useAnthropicChat`, `askAwayThunks` and the card thunk), the `claudeCards` reducer in `src/store/reducers/index.ts`, `cardAnswerSchema` exported from `studyCardSchema.ts`, the new optional `toolDisplay` prop of `ChatMessageList`, and the `claudeCards` slice (`launched` replaced `targetChosen`; `useClaudeCards` returns `launchFor`, not `chooseTarget`). The IDE lint tool is not reliable for cross-file generics (see `00_overview.md`).

**Gotcha for the next agent:** a file that was appended to with PowerShell `Add-Content` can end up with mixed line endings, and then the editor tool's multi-line matches fail on the CRLF part. `claudeCardsThunks.ts` was repaired to all CRLF. Match single lines, or normalise the file, rather than fighting it.

**What exists (the card screen):**
- **Screen:** `learn/admin/claude/page.tsx` (gated on `claudeRequests.write` and `storedPdf.read`) renders `ClaudeCardsWorkspace` (the "start from a section" notice when no section is set), which renders `ClaudeCardsConversation` (chat on the left, `ProposalsPanel` on the right at 32 rem, the `AttachPagesPanel` above the chat). It is in no nav menu.
- **State:** `claudeCardsSlice` (`sessionId`, `target`, `turns`, `queuedReferences`, `pendingText`, `approvedToolUseId`, `approvalPlan`, `isApproving`, `unannouncedApproval`), `claudeCardsSelect`, `claudeCardsThunks` (`sendClaudeCardsPrompt`, `approveClaudeCardsProposal`), `useClaudeCards`.
- **Tools and prompt:** `claudeCardsTools.ts`, `_tools/showPagesLogic.ts`, `_tools/proposeCardsLogic.ts`, `claudeCardsPrompt.ts` (about 4,200 characters, fixed). A proposal is read from the kept turns (`findLatestProposal`), not stored.
- **Page attach:** unchanged by decision. The manager attaches the first pages with the `AttachPagesPanel`, and Claude opens more with `showPages`.

**Possible next work (the user decides):** more on the card screen (what is not yet said); piece 7 (tune the prompt on a real chapter, the "what else is important" follow-up, recall of a saved conversation and what it does about approval, which the history does not record: decision 13); then piece 8 (the skill, conventions, an `AGENTS.md` row). `AttachPagesPanel` is the one temporary part (`90_cleanupPhase.md`). **Still untried:** the large-attach cache case (question 24).

**Known limits worth remembering:**
- A conversation holds at most 100 pages (`MAX_DOCUMENTS_PER_REQUEST`), and all of them are resent on every call, cached. `showPages` refuses past it and tells Claude to say so.
- `claudeSession` saves the whole fixed prompt on every turn (about 4,200 of the 8,000 characters allowed). Revisit if the prompt grows (question 23, answered: keep saving it).
- Approval is not in the saved history, so a recalled conversation could show cards that were already saved (decision 13).
- The card's `note` is "<file>, PDF page N". Cards carry no tags and no picture.
