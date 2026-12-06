# Claude card-writing plan: findings from reading the existing consumers (piece 0)

What the three existing consumers of `src/app/anthropic/` do, what is worth keeping, and what will not carry over. This file **describes**. It does not decide conventions: what becomes a convention, and what goes into the project skill, is discussed in piece 8.

> **Agents:** read this before piece 1 or 2 (it names the code those pieces change) and before piece 4 or 6 (it names the state and rendering problems). Findings that changed the plan are marked **Changes the plan**.

## What was read

`anthropic.readme.md` and every file in `src/app/anthropic/` except `api/route.ts`, `api/AnthropicContract.ts`, `page.tsx` and `_components/AnthropicChatWorkspace.tsx`. All of `src/app/askAway/` except `page.tsx` and `TopicDetailQuickEditDialog.tsx`. In `claudeSession`: the readme, schema, model, logic, slice, route and the two chat components (`ChatMessageList`, `UsageSummary`). Old `study`: `submitCardsTool.ts`, `generateChunkServer.ts`, `studyRequestSchema.ts`. Not read: `studyPrompts.ts`, `ChatInput`, `useClaudeSessions`, and the `claudeSession` select and types. The `ide_*` index tools were not available, so plain file reads were used.

## The three consumers side by side

| | `/anthropic` test page | `askAway` | old `study` |
|---|---|---|---|
| Where the tool loop runs | Browser, one HTTP request per model call (`sendViaApi`) | Browser, the same | One server request per chunk, calling `sendToAnthropic` directly |
| Conversation state | Local `useState` | Redux slice: `sessionId`, `turns`, `currentTopicKeys`, `pendingText` | None: each chunk stands alone |
| Tools | A demo tool | `markTopicsRelevant` and `getNow`, built with `dispatch` and `getState` | `submitCards`, which gathers into a local object |
| Saved | No | Yes: `appendTurn`, in the background, `showLoading: false` | Saves cards only, not the conversation |
| Documents | None | None | One whole PDF per request |
| Time budget | The route's `maxDuration` per call | The same | One shared deadline passed into `send`, each call given what is left |
| Prompt | Typed by the user | An editable template from settings, plus code-owned tool rules and topic list | Built in code |

## Worth keeping

1. **Pure logic apart from wiring.** `planTopicMarking`, `collectMarkedTopicKeys`, `buildAskAwaySystemPrompt` and `findCombinationPartners` take plain inputs. The tool, thunk and select files stay thin, which is what `AGENTS.md` asks for.
2. **State rebuilt from the conversation, for state that only grows.** `turnFinished` replaces `currentTopicKeys` with what `collectMarkedTopicKeys` finds in the turns that were kept, so a turn trimmed out of the history takes its effects with it. It also restores a recalled conversation with no stored field. This works for marked topics because they are never undone. See **Changes the plan** 1 for why it does not carry over to proposals.
3. **Tools read state when they run, not when they are built.** A prompt can take several model calls. The tool is synchronous where two calls in one reply must not both decide something is new.
4. **Code-owned and author-owned prompt parts are separate.** `TOOL_RULES` and the topic list are in code, and the template is editable. The prompt builder fails instead of cutting the topic list. Topics are sorted, so the same input gives the same bytes, which also suits caching.
5. **Tool failures go back to Claude as results.** `runToolLoop` turns a thrown error into an `is_error` result. Study's `submitCards` says nothing was saved and names what to fix.
6. **Hooks expose actions only.** `useAskAway` has no selectors.
7. **The thunk says why it is a plain thunk** and not a `createStandardThunk` (a prompt outlasts navigation, and the tool reads the live store).
8. **Study's deadline pattern.** One budget for the request. No call is started that cannot finish, because the route's own limit would kill the request and lose the cost.

## Will not carry over, or needs work

1. **The turn assembly is written twice.** The `ChatTurn` object, `buildTurnStats` and `buildTurnNotice` appear in both `useAnthropicChat` and `askAwayThunks` (already in the plan's impact table).
2. **A tool can only return a string.** `AnthropicTool.run` is `Promise<string>` and `ToolResultBlock.content` is a string, so `showPages` cannot attach pages (already in the plan).
3. **`TokenUsage` has two fields.** `sumUsage`, `computeCallCost`, `buildTurnStats`, `latestContextTokens`, the stats schema in `claudeSessionSchema` and `UsageSummary` all assume plain input tokens (already in the plan).
4. **Study's reusable parts live in `study`.** The deadline-budgeted `send` wrapper is in `generateChunkServer.ts`, and the overview forbids importing from `study`. If it is wanted, it moves into `anthropic/`.
5. **`ChatMessageList` shows every tool call as one truncated line** (`Called name {json}`). That is wrong for `proposeCards` and `showPages`. `describeToolResults` also assumes a string `content`. The component is shared with `askAway`.
6. **Some limits are module-wide.** `MAX_SYSTEM_CHARS` (8,000), `MAX_MESSAGES` (100) and `MAX_REQUEST_CHARS` (200,000) apply to every caller of `checkSendMessageParams`, and the request cap is explained in terms of Haiku's price step.
7. **`claudeSession` stores `system` on every turn.** A larger card-writing prompt is repeated per turn. `MAX_SYSTEM_CHARS` also bounds it.
8. **No screen recalls a saved conversation.** `getTurns` and `chatTurnsBySessionId` exist, but `askAway` only offers Clear. Piece 7's "replay a saved conversation" needs a recall path built.

## Changes the plan

1. **Proposals cannot be rebuilt from saved tool calls the way topics can.** Marked topics only grow. A proposal has a life: accepted, rejected, edited, and the history records none of it. Rebuilding would bring back cards the manager already dealt with, and a rejection leaves no trace at all. **Decided (user, 2026-12-05): the simple way.** Proposals are session state only. They are not stored and not rebuilt, and a recalled conversation starts with none pending. The saved `proposeCards` calls remain as the audit trail. Accepted cards persist as ordinary cards with the source page in the note. This answers question 13.
2. **A proposal needs an identity that no reducer mints.** `tool_use` id plus the index within that call would do. Not settled: when the proposals enter the slice (while the loop runs, as the markings do in `askAway`, or when the turn finishes), and what happens to one that was accepted or rejected from a turn that is then trimmed (`01_openQuestions.md` 20).
3. **`trimToLastCompleteReply` can discard page references.** It keeps replies only up to the last assistant message that has text and no tool call, so a turn ending on a tool call is dropped whole. If `showPages` adds a reference during such a turn, the reference must be dropped too, or the panel shows pages Claude never held. This is the same "replace on `turnFinished`" problem as the topics (`01_openQuestions.md` 21).
4. **A browser loop needs no shared deadline.** `askAway` runs the loop in the browser, so every model call is its own request with its own `maxDuration`, and the plan follows it. What must fit in one `maxDuration` is a single call carrying up to 40 page documents (piece 3 measures it).
5. **Card-writing instructions are fixed in code.** `askAway` splits an editable template from code-owned rules. For card writing, **decided (user, 2026-12-05): fixed in code**, with no template in settings. Simpler, and the prefix stays identical for caching.