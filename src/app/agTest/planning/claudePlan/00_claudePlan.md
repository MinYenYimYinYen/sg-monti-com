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
| 2 | **Claude acts on state through tools**, run in the browser as in `askAway`: `showPages` (opens a page range in the PDF panel and attaches those pages to the conversation), `proposeCards`, and later revise, withdraw and list-existing-cards tools. Names and shapes are settled in pieces 5 and 6. |
| 3 | **Pages are never joined.** The server sends one `document` block per stored page, each titled with its real PDF page number, so Claude can cite exact pages. A chapter is 20 to 40 pages. Slowness is acceptable. We may raise our own limits (`MAX_DOCUMENT_BYTES`, `MAX_DOCUMENTS_PER_REQUEST`). We may not exceed Vercel's limits. |
| 4 | **Chunking is the fallback, not the plan.** If a range does not fit in one request, send it as several prompts. Hard-coded instruction text tells Claude that is happening, to answer only "ok" and wait, and that the final one says "last one". Preferred mechanics: the server writes the "ok" assistant replies into the history itself, so no model call is spent on them. |
| 5 | **Bytes never reach the browser.** Pages go Mongo to server function to Anthropic. The browser holds only a small page-reference block (`pdfKey`, first page, last page) in the conversation. Vercel's 4.5 MB request-body limit therefore does not apply. `maxDuration` and function memory do. The earlier statement that "documents are never sent" was true only of the browser route `/anthropic/api`, which keeps rejecting them. |
| 6 | **Prompt caching, 1 hour TTL, opt-in per request.** Without it every call re-bills the whole chapter at full price. See "Caching" below and `01_openQuestions.md`. |
| 7 | **Where code goes.** Refactors to how Claude is called belong in `src/app/anthropic/`. The feature goes in `src/app/learn/admin/claude/` (hooks, components, a conversation slice and select, thunks, tools, route). Planning docs stay in `src/app/agTest/planning/claudePlan/`. |
| 8 | **Source page goes in the card's `note`**, with the file name (for example "Pest Control Handbook, PDF page 12"). Cards still do not reference PDFs by key. |
| 9 | **Proposals are session state.** A conversation slice holds `Record<conversationId, ProposedCard[]>`. A thunk creates them, as the manual card workflow already does, and some of its pure functions become shared. Accepting a proposal saves it exactly as a manual card is saved, then an action removes it from the proposed list. Proposed cards use the same preview component as manual cards. How to show many proposals at once is deferred. |
| 10 | **The conversation is saved in `claudeSession`** with `kind: "studyCards"`. Proposals are not stored with it (decision 13). |
| 11 | **Model: probably Sonnet, probably with the 1M context window.** To be discussed before piece 3. |
| 12 | **A skill and conventions for the anthropic feature.** This is the third consumer (the `/anthropic` test page, `askAway`, old `study`), so we distill what worked and what did not, write conventions, and write a project skill, so the fourth does not differ again. Piece 0 only **describes** what the three do (`02_findings.md`). What becomes a convention is discussed in piece 8. |
| 13 | **Proposals are not stored and not rebuilt** (settled 2026-12-05, which narrows decisions 9 and 10). A recalled conversation starts with no pending proposals. The saved `proposeCards` calls are the audit trail. Reason in `02_findings.md`. |
| 14 | **The card-writing instructions are fixed in code**, with no editable template in settings (settled 2026-12-05). The prefix stays identical for caching. |

## How it works

- **The API is stateless.** Claude remembers nothing between calls, so every call carries the whole conversation. Our conversation lives in the conversation slice and in `claudeSession`. There is nothing to keep alive on Anthropic's side.
- **Page references.** A `showPages` call leaves a reference block in the conversation. The feature's server route expands each reference into per-page `document` blocks on every model call, using a resolver passed in by the feature, so the anthropic module never imports `storedPDF`. The loop's send function reads the current references each call, so a page opened mid-turn is visible on the next call of the same turn.
- **Where the pages go in the history.** A tool result is a string, so it cannot carry a picture. The loop appends the attachment to the same user message, after the `tool_result`. The history stays append-only, which is what keeps the cached prefix valid.
- **Caching.** The prefix (system prompt, tools, earlier messages, the page documents) must be byte-identical from call to call, in the same order. Anything that varies before the breakpoint, such as a timestamp in the system prompt, turns every read into a new write. The saving is in what Anthropic processes and bills, not in what we upload: the server still rereads the pages from Mongo and sends them on each call. At the 1-hour setting a write costs more than a 5-minute write, and a read is much cheaper than plain input. The hour restarts every time the prefix is reused. After a longer gap nothing breaks: the next prompt pays one rewrite. Figures are unverified, see `01_openQuestions.md`.
- **Capabilities.** The route needs `claudeRequests.write` and `storedPdf.read`. Settle the exact gate with the `permission` skill in piece 3.
- **Proposals and audit.** `ProposedCard` is the same shape as `SaveStudyCardParams`, so a proposal can be saved without translation. Every `proposeCards` call is already in the saved replies as a `tool_use` block, which is the audit trail. Proposals are **not** rebuilt from it (decision 13): unlike `askAway`'s marked topics, a proposal can be accepted, rejected or edited, and the history records none of that.

## Impact of the refactors on existing consumers

Consumers today: the `/anthropic` test page (`useAnthropicChat`), `askAway` (`askAwayThunks`, `askAwayTools`, `askAwaySelect`), old `study` (`generateChunkServer`, `submitCardsTool`, `studyRequestSchema`), and `claudeSession` (`claudeSessionSchema`, the usage and chat components). Nothing under `src/__tests__` covers the anthropic module, so a break would not be caught by a test.

| Change | Affects | Effect |
|---|---|---|
| Caching as an opt-in request option, default off | all | None until a consumer opts in. `askAway` could opt in later, as its own decision. |
| Optional cache fields on usage | `sumUsage`, `computeCallCost`, `buildTurnStats`, `contextTokens`, the stats schema in `claudeSessionSchema` | With caching, input tokens exclude cached ones, so cost, context size and the Haiku 100k price-step check must add all three kinds. With the fields absent, results are identical. |
| Higher document limits and a total-bytes check | old `study` only | It only loosens. |
| A page-reference block type | `chatMessageSchema`, `claudeSession` | `/anthropic/api` keeps the base schema and still rejects it. A saved `studyCards` turn needs a schema that allows it. |
| Tools may return text plus attachments | `runToolLoop`, `defineTool` | Backward compatible: a tool returning a string behaves as before. |
| Move the duplicated turn assembly (`buildTurnStats`, `buildTurnNotice`, the turn object) into the anthropic module | `useAnthropicChat`, `askAwayThunks` | Small mechanical edit. About 25 lines are duplicated today. |

Because only `study` ever sent a document, and it keeps working unchanged, existing modules are safe as long as every new option defaults to the old behavior.

## Build order

Each piece is tried by hand before the next. Details are settled in a numbered file in this folder before the piece is built.

0. **Describe the existing consumers** (reading and a document only). **Done 2026-12-05:** `02_findings.md` describes what the three consumers do, what is worth keeping and what will not carry over. It does not decide conventions. Those, and the skill, are discussed in piece 8.
1. **Anthropic: caching and usage.** Opt-in option, cache fields in usage, pricing and the context-size figure. Tried on the `/anthropic` test page by checking that the second prompt reads from the cache.
2. **Anthropic: documents.** Multi-document limits, a total-bytes cap, tool results with attachments, the reference block and its server-side expansion with an injected resolver.
3. **Feature route and measurement page** in `learn/admin/claude/api`. Measure tokens per page, latency, cache write and read counts, and multi-document acceptance on a real chapter. Write the results into the plan. Decide the model and context window here.
4. **Conversation slice, select and thunk**, saved to `claudeSession` with `kind: "studyCards"`, with a plain chat and the PDF panel.
5. **Tools and instructions:** `showPages`, `proposeCards`, the card-writing instructions (prompt and answer work in either direction, a list's prompt is its name, formats `text`, `points`, `steps`), and the validators shared with the manual card form.
6. **Proposal UI:** the shared preview component, accept, reject, edit in the manual editor, and click a proposal to jump the PDF panel to its source page (`StoredPdf` keeps its page in local state, so it needs a way to be told a page).
7. **Tune on a real chapter:** the follow-up question about important material not in the objectives or terms, replaying a saved conversation, and the chunking fallback if one request is not enough.
8. **Finalize** the skill and conventions, add a row to the skills table in `AGENTS.md`, and any shared helper still duplicated.

## Rules for this work

- Plan in pieces, not in detail early. Do not run `tsc` or the dev server; remind the user to run `npx tsc --noEmit` after piece 1 and 2, which change shared types.
- Follow `AGENTS.md` and its skills (`data-module`, `api-route`, `permission`, `ui-styling`).
- Ask before writing tests, and read `src/__tests__/testing.readme.md` first. Pure anthropic helpers (pricing, usage sum, request checks) are the first candidates, since the module has none.

## Status

**Planned. Nothing is built.** Piece 0 is done: `02_findings.md` describes the existing consumers. It changed the plan in two settled ways (decisions 13 and 14, proposals not stored, instructions fixed in code) and raised open questions 19 to 23. Next: the first measurements in pieces 1 and 3. Open questions are in `01_openQuestions.md`.