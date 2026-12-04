# Learner UX plan (step 7)

Settled with the user in the step 7 planning conversations. **Pieces 1 and 2 are built (see "Status"); pieces 3 to 6 are not.** Where this file and `02_deckCreationUx.md` or `03_assignmentAndReportingUx.md` disagree about the learner side, this file wins.

> **Agents:** read `00_overview.md` first, then this file when planning or building the learner screens, the scheduler, the study queue or pacing. Read `01_dataRequirements.md` ("studyCards", "cardSchedules", "reviewLogs", "deckAssignments", "Access") before changing any module named here. Read `src/app/study/study.readme.md` section 8 only to understand the old scheduler and queue. **Never import from `study`.**

## Goal

A learner opens Flash Cards, sees their assigned decks with how they stand, studies cards quickly, and knows when they are done and what is coming back. **It must work well on a cell phone**: most learners are employees with a few minutes between jobs.

## Decisions

| # | Decision |
|---|---|
| 1 | This file is `04_LearnerUXPlan.md`. It records the decisions and the plan. |
| 2 | **Phone first** (see "Mobile rules"). |
| 3 | Routes: `learn/page.tsx` is the learner's entry point (My decks). The study screen is `learn/assigned/[assignmentKey]/page.tsx`. **No `learn/study/` folder**: the extra segment was only a verb prefix, and `assigned` reads as "the deck assigned to me". **No `learn/layout.tsx`**, because it would also wrap `learn/admin`. Each learner page gates itself with `GatedPanel` on `studySession.read`. |
| 4 | **Interval hints on the answer buttons are wired up but off**: the flag is `false` (see "Interval hints"). It was named `SHOW_INTERVAL_HINTS`; decision 14 moves it into the one config object as `STUDY_CONFIG.display.showIntervalHints` (**the user has not confirmed the nested name; ask if they want the flat one**). |
| 5 | **Learn-ahead, as Anki does it:** when nothing else is due, a learning or relearning card due within `STUDY_CONFIG.session.learnAheadMinutes` (20) is shown early. |
| 6 | **"Study 10 more"** (`STUDY_CONFIG.session.studyMoreBatchSize` = 10). When nothing else can be studied now, a button loads 10 more: new cards if any remain, otherwise the 10 scheduled soonest. It can be pressed repeatedly. |
| 7 | **Pace:** `STUDY_CONFIG.session.newCardsPerDay` = 20. With a `goalDate`, the deck card shows the pace needed. The daily limit stays at 20 and rises only when the pace needed is higher, so a learner who must do 26 a day can finish and one who needs 6 is not throttled. The rule is defined once, in a const and a pure function (see "Pacing"). |
| 8 | **No single-assignment shortcut.** The deck list always shows, because it carries the pace and progress information a bypass would hide. |
| 9 | **Hints override while working ahead:** when a review-phase card is shown before it is due, both buttons show their hints even though the hints flag is false, so the learner sees how far they are pushing the schedule (see "Interval hints"). |
| 10 | The answer buttons say **"I Knew It"** and **"I Missed"**, matching the stored outcomes `knew` and `missed`. The old module said "I didn't". |
| 11 | **No undo in v1.** Answers are append-only and insert-only by design. A mis-tap costs one card a short step. |
| 12 | **No timeline on the card itself.** The buttons and the override in decision 9 are the only feedback about the schedule. If they prove not to be enough, a short "Ahead of schedule" label beside the hints is the cheapest next step. |
| 13 | The **card preview** deferred from step 4 is built here: the admin card editor gets a Preview button that shows the same `StudyCardView` the learner sees, in a preview-only mode. **Built and tried by the user: looks good.** |
| 14 | **Every tunable learning value lives in one config file**, `src/app/studyDecks/studyConfigConst.ts`, exporting one `STUDY_CONFIG` object that imports nothing. **Why (the user's reason):** these values could become a user-configurable data module one day, and imports are easiest to sort out if the config already sits in one place. Sections: `scheduling` (learning and relearning steps, graduating interval, starting ease, ease floor, ease changes, minimum and maximum interval, goal-date buffer days), `session` (`learnAheadMinutes` 20, `studyMoreBatchSize` 10, `newCardsPerDay` 20, `reviewsPerDay` 200) and `display` (`showIntervalHints` false, the nested name confirmed by the user). **No `timeZone`** (decided in piece 2): the business is in one time zone, so days are the device's local days, as in `dateStrings`. That holds while the day logic runs in the browser; a server (UTC) would need a zone passed in. Pure functions take their **section** as a parameter and derive their parameter types from the config file, so a future data module can replace the object without touching them. Left where they are (not learning settings): `STUDY_SESSION_STALE_MS`, `studyCardConst` (storage limits), `REVIEW_OUTCOMES` (data model). The learner constants no longer go in `learn/_lib/learnerConst.ts`, which is not created. |
| 15 | **Selectors merge with `createSelector`; pure functions hold the business rules, not the merging** (the user's convention). State stays in sync with the database: an answer is recorded in the database and in the slice, and every selector that depends on it re-runs. Heavy selector branches elsewhere in the project over thousands of records do not lag, so re-running is accepted. If it ever lags, find another strategy then. |
| 16 | **One frozen clock, `queueAsOf`, in `studySessionSlice`** (see "The clock"). It replaces the old module's ticking `useNowMs`, which is not recreated. |
| 17 | **`cardSchedules/` holds pure functions only: no select file, no slice.** The learner's answers live in `studySession`'s slice, and `cardSchedules` is a child of `studyCards`, so it cannot import `studySession`. The selectors that call the fold are in `studySession`. **The goal-date cap is applied inside the fold, not after it**, because the early-answer rule reads a card's due time and must see the capped one (see "Scheduling"). |

## Mobile rules

- Layout is designed for about **375px** width and one-handed use.
- Touch targets are **48px or taller**. The answer buttons sit side by side in a bottom bar in the thumb zone, and they grow a little when the hint line is shown.
- Nothing depends on hover. Keyboard shortcuts (Space or Enter to reveal, 1 and 2 to answer) are extras for desktop.
- Use `dvh` units and respect safe areas, so a phone's browser bars do not cover the buttons.
- Every page's outermost element establishes its own scroll context (see the page scroll convention in `AGENTS.md`).
- **Layout bugs are not caught by pure tests.** Each screen needs a look at phone width in the browser before it is called done.
- **Not verified:** how `NavMenu` behaves on a phone. Check it when building piece 4 (the Flash Cards link is there).

## Screens

### My decks (`/learn`)

One card per assignment, always shown, even for a single assignment:

```
Pest Control Category 7
Goal: Mar 3 (41 days)
[progress bar: not started / learning / learned]   38 of 120 learned
Needed pace: about 6 new cards a day
Today:  12 new . 3 learning . 9 to review
                                   [ Study ]
```

- Title, description, the goal date as a countdown, and a segmented bar of **Not started, Learning and Learned**.
- Today's counts are the same ones the study screen will serve.
- With a `goalDate`, the card shows the **pace needed** (whether or not it is above the default 20). Without one, it shows nothing about pace.
- When nothing can be studied now, the button reads "Done for now" and the card says when the next card comes back.
- No assignment: "Nothing is assigned to you yet. Ask your manager."
- **Sections are never shown.** A learner never sees the section concept.

### Study (`/learn/assigned/[assignmentKey]`)

```
<- Pest Control Category 7                 New 12   Learn 3   Review 9
---------------------------------------------------------------------
  [ picture, cropped, if the card has one ]

  What are the justifications for pest control?

  [                Show answer   (Space)                ]
```

After the reveal, the answer is drawn in its format (text, points, numbered steps), then the note, and the bottom bar shows:

```
 +-----------------+   +-----------------+
 |  I Missed       |   |  I Knew It      |
 |  Show in 10m    |   |  Show in 5d     |   (hint lines only when shown)
 +-----------------+   +-----------------+
```

- **Top bar:** a back link, and the day's New, Learning and Review counts, with the type of the card on screen marked.
- **Front:** the prompt, and the picture through `CroppedPicture`. Recognizing the picture is the question, as in the old module.
- **Answers are optimistic.** The next card shows at once. The slice adds the answer locally, and the server row replaces it by `reviewKey` when it arrives. A failure removes it and toasts. This changes the `submitReview` fulfilled case in `studySessionSlice.ts` from "skip if present" to "replace by key", and adds `pending` and `rejected` cases, like the optimistic reorder in the other slices. A pending answer carries `queueAsOf` as its time (see "The clock"), which the server's `reviewedAt` replaces.
- **The `reviewKey` is minted when the card is shown**, not when a button is pressed (already documented on `useSubmitReview`), so every retry of one answer carries the same key.
- Each new card is mounted with a `key` of the card, so it starts with its answer hidden and no effect resets anything.

### Done for now

- "You're done for now. Answered 24, knew 19."
- When the next card comes back, and whether today's limit held cards back.
- **"Study 10 more"** (decision 6) when there is anything to load. It is a **session-only extra allowance**: today's count comes from the log, so after a reload the limit shows as reached and the button appears again.
- With every card learned: "You've learned every card. Cards come back for review as they fall due."
- With learn-ahead at 20 minutes and the 1 and 10 minute steps, a missed card comes straight back when nothing else is due. So there is **no separate "waiting" screen**: this one only appears when the next card is more than 20 minutes away, which means a review-phase card.

## Interval hints

Each button shows **the result of pressing it, not the card's current schedule**: the scheduler is run on the card as if that button were pressed now, through the same pure function a real answer goes through, so a hint can never disagree with what is later derived from the log.

- It includes the goal-date cap, so a card near the goal shows the capped time.
- It counts from `queueAsOf` (see "The clock"), the same instant the card on screen was chosen at, while the server stamps the real time. A hint may be off by seconds or a little more, which is fine at this granularity.
- The flag is `STUDY_CONFIG.display.showIntervalHints` (false), in `studyConfigConst.ts` (decision 14).
- **Override (decision 9):** hints show when the flag is true, **or** when the card is a review-phase card whose due time is later than now. The check is the pure function `isStudyingAhead({ dueAt, now })`. It reads the card's own schedule, not which button was pressed, so it holds after a reload. Learn-ahead learning cards and new cards follow the constant alone, because hints on every missed card would be noise and a new card has no schedule to be ahead of.
- With the override on, both buttons show hints, so the learner sees the cost of missing as well as the gain from knowing.
- With hints off, the label line stays the same size, so the buttons do not jump.
- **Formatting** (`describeInterval`, pure; the cut-offs are a first guess):

| Duration | Shown as |
|---|---|
| Under 1 hour | `10m` (never `0m`, minimum `1m`) |
| Under 1 day | `3h` |
| Under 30 days | `5d` |
| Under 365 days | `2mo` |
| 365 days or more | `1y` |

The text reads "Show in" plus that value. The scheduler's interval cap is 365 days, so `1y` is the longest hint.

- **A hint shows where a card lands, not how far it was pulled in.** "25 days" does not say the card was not due for 5 more. Decision 12 leaves that to watching real use.


## Pacing

- `STUDY_CONFIG.session.newCardsPerDay` = 20 (the default pace).
- New cards today = `max(newCardsPerDay, neededPace)`, where `neededPace` = `ceil(unseen cards / study days left)` when the assignment has a `goalDate`. With no `goalDate` it is just the default.
- The deck card's "pace needed" figure is `neededPace` itself.
- It is a pure function (`studyPacingLogic.ts`, in `studySession`) that takes `STUDY_CONFIG.session` as a parameter, as the old module did with its config.
- The day boundary is the device's local midnight (no time zone setting, see decision 14). "Today" is the `queueAsOf` instant's local day (`dateTimeStrings.dayOf`), so midnight is noticed at the next decision point, not live. "New cards today" counts schedules whose `firstReviewedAt` falls on that day.
- **To settle when building:** exactly what "study days left" counts (a first guess: today through the last day the goal-date cap allows, never less than 1), and the daily cap on reviews. The goal-date cap bunches due dates before the goal, so pacing must expect that.

## Scheduling (decided in the earlier planning, restated)

- The schedule is derived from `reviewLogs`: a port of the old two-button SM-2 (learning steps 1 and 10 minutes, relearning step 10 minutes, starting ease 2.5, floor 1.3, intervals 1 to 365 days, graduating interval 1 day), a goal-date cap that moves a due date earlier and never changes interval or ease, and `isDue`. See `01_dataRequirements.md` ("cardSchedules").
- **The fold runs in the browser** (recommended and adopted for now): `getMyReviews` already loads fresh, one learner's history is small, and an algorithm change ships with no migration. Revisit only if a long history proves heavy. The pure code does not care where it runs.
- **Early credit (settled, option A; built).** A plain port would reward a learner who studies ahead with the full growth, with no extra evidence of memory, and the hints would flatter. So a review card answered "knew" before it is due **still grows, but only by the share of the wait the learner let pass**: new interval = `max(intervalDays, intervalDays x min(1, elapsed / given) x ease)`, where `given` is the time from the last answer to the (capped) due time and `elapsed` the time from the last answer to this one. On time or late it is the plain `interval x ease` (lateness earns no bonus), and an answer never shortens the interval. With a 10-day interval and ease 2.5: 25 days on time, 20 at day 8, 15 at day 6, 10 at day 4 or sooner. A miss is a normal lapse early or not. Learning and relearning cards ignore the rule. The hints run the same function, so they show the real number. My own rule: I could not verify what Anki does. Options B (no growth when early) and C (a plain port) were declined.
- **The goal-date cap runs inside the fold** (decision 17; built). `deriveSchedules` takes the assignment's `goalDate` and caps each review-phase due time as it goes, so the early-credit rule judges an answer against the capped due time. The cap is the later of (start of the day `goalBufferDays` before the goal) and (answer time plus the minimum interval), and moves only `dueAt`, only earlier. **Once the goal date has arrived there is no cap** (an answer on or after it is not capped), so nothing stays on a daily repeat after the test. A manager changing the goal date re-derives everything correctly, because the fold always runs from the answers.
- **Time is strings everywhere** (the "all dates are strings" rule). Every scheduler function takes the answer's time as an ISO string and returns ISO strings, and nothing in `cardSchedules/` reads the clock. `dateTimeStrings.ts` (beside `dateStrings.ts` in `src/lib/primatives/dates/`) holds ISO instants: `addMinutes`, `addDays`, `isAtOrBefore`, `earlierOf`, `laterOf`, `minutesBetween`, `dayOf` and `startOfDay`, all in the device's local time (no zone parameter, no `date-fns-tz`). `now` is not in it, because the one clock is `queueAsOf`.
- **`CardSchedule` fields (built):** `cardKey`, `phase`, `stepIndex`, `intervalDays` (the earned interval, never touched by the cap), `easeFactor`, `lapses`, `firstReviewedAt`, `lastReviewedAt`, `dueAt`. A card with no answers has no entry (it is new).

## The clock (decision 16)

**One frozen instant, `queueAsOf`**: an ISO string, or null before a session starts, in `studySessionSlice`. It is "when the queue was last decided", not live time.

- **Why frozen:** a clock that follows real time changes the queue under the learner. They read card A, a learning card comes due, "learning cards first" puts it on top, and the card on screen swaps. So the time that drives the queue stays still while a card is on screen. This is why one clock replaces the `cardNow` and `sessionNow` pair that was floated.
- **Why not set on render:** React forbids dispatching during render, and the React Compiler rule in `AGENTS.md` rejects side effects there. A clock that changes whenever React happens to render is the out-of-step problem the user dislikes in `useEffect`.
- **Why not the initial state:** it runs once at module load, so in a tab left open for hours it would mean "when the page loaded". It may also differ between server and client (not checked: `makeStore` is in `src/store/index.ts`, but where it is called was not found). The initial state precedent in `salesTaxUISlice.ts` and `corruptedSyncRecordSlice.ts` is a default day, which tolerates staleness. Our queue does not.
- **It advances only at decision points:**

| Event | Who dispatches | Why |
|---|---|---|
| The session opens | the hook that loads the reviews | the first queue |
| An answer is recorded | `useSubmitReview`, in the click handler | the next card is chosen at that instant |
| The tab becomes visible again | a `visibilitychange` listener | a phone that slept must not resume on a stale queue |
| A card's wake-up time arrives | a timer | only on the "done for now" screen |

- **Event handlers and the visibility listener may call `Date.now()`**, which is why they work. **The timer is the only effect, and it is a legitimate one** (it waits on an external system, the clock). It depends on one value, the wake-up time, so it re-runs only when that changes. The wake-up time is the next card's due time minus `learnAheadMinutes`.
- **The optimistic answer's time** is `queueAsOf`, set one line earlier in the same handler, so the fold and the queue are on the same instant. The server's `reviewedAt` replaces it when the row comes back.
- **It keeps `createSelector` healthy.** reselect's default memoizer keeps primitive arguments in a plain `Map` that is not evicted (read in the reselect source; not tested here), so a clock that ticked every 15 seconds would add an entry per distinct value, about 240 an hour. A decision-point clock changes a few dozen times a session, mostly together with the answers, so the selector would recompute then anyway. The old 15-second tick is dropped.
- **Selectors take `queueAsOf` as an input selector** beside the cards, answers and assignment. Hints and `isStudyingAhead` use it too, so what the learner sees is consistent with the card on screen. Components render nothing until it is set.
- **Open items:** (a) server clock skew: the server stamps the real `reviewedAt` and replaces the optimistic row, so a phone clock that is off by minutes shifts the derived schedule slightly when the server row arrives. Accepted: it can only shift due times by that amount and cannot corrupt the answer order. (b) "done for now" wording is up to a few minutes stale between wake-ups and visibility changes, which is fine for "next card in about 8 minutes".

## Data and logic

The learner holds `studySession.*` only, and must not hold `studyCards.read` (it lists everyone's cards).

- **New op `getMyDeckCards`** in `studyDecks/studySession`, gated by `studySession.read`. The assignment must be the caller's (the same check `getMyReviews` makes). It returns the deck's cards already in learner order (section `sortOrder`, then card `sortOrder`) **with no section data**, which keeps the "learners never see sections" rule and avoids a read of sections the learner has no capability for. `orderCardsForStudy` from `studyCards` is the existing helper for the order.
- **Open: picture sizes.** `CroppedPicture` needs a picture's size from `storedImageSelect.docByKey`. It is not verified whether loading that metadata for a learner is acceptable: it may load metadata for every picture, not just the deck's. If so, `getMyDeckCards` should return each card's picture size instead.
- **The clock is settled** (see "The clock"). The old module's `useNowMs` is not recreated.
- **Where the code goes (settled with the user).** Pure functions only in `cardSchedules/`, merging in `studySession` selectors (decisions 15 and 17):

```
src/app/studyDecks/
  studyConfigConst.ts                 NEW  STUDY_CONFIG, imports nothing (decision 14)

  studySections/studyCards/cardSchedules/   (derived, pure functions only, no select file)
    CardScheduleTypes.ts              CardSchedule, SchedulePhase, ScheduledAnswer
    stepProgression.ts                learning and relearning steps, graduation (split from scheduleStep)
    scheduleStep.ts                   one answer in, the card's new schedule out (early-credit rule)
    goalDateCap.ts                    capDueAtForGoal
    deriveSchedules.ts                folds the ordered answers, takes goalDate (cap inside the fold)
    previewOutcomes.ts                what each button would do (feeds the hints)
    scheduleTiming.ts                 isDue, isDueWithin (learn-ahead), isStudyingAhead

  studySession/
    studySessionSelect.ts             createSelector merges: cards, answers, assignment, queueAsOf
    studyQueueLogic.ts                piece 3, pure
    deckStandingLogic.ts              piece 4, pure
    studyPacingLogic.ts               piece 6, pure
    + getMyDeckCards op, slice state (incl. queueAsOf) and selectors (piece 3)

src/lib/primatives/dates/dateTimeStrings.ts   NEW  ISO instants (no `now`)
src/app/learn/_lib/describeInterval.ts        NEW  "10m", "5d" (piece 5)
```

  - File names follow the repo's `xLogic.ts` pattern, split into small files rather than one big logic file. **The user was not asked about the granularity of `cardSchedules/` (six small files) and did not object: the next conversation may merge files if it prefers.**
  - `cardSchedules` cannot import `studySession`'s types (`MyReview`). The fold takes `Pick<ReviewLogDoc, "cardKey" | "outcome" | "reviewedAt">[]`, which `MyReview` already satisfies. `ReviewLogDoc` comes from `reviewLogs`, a sibling data module in the same subtree.
  - **`studySession` imports `cardSchedules`: one derived module importing another.** The nesting rule in `01_dataRequirements.md` does not mention this case. It is safe (the dependency points one way), so **add a sentence to the rule** when it is built.
  - The components select the merged result and call the pure queue functions in render with `queueAsOf` (the cheap business-logic call), and the pure files hold the rules. The merge itself is in `createSelector`.
  - Tests, when asked for, go under `src/__tests__/` mirroring these paths, as the engine tests do.
- **Constants:** all in `STUDY_CONFIG` (decision 14). Pure functions take a section as a parameter.

## Components

- **Shared, in `learn/_components`:** `StudyCardView` (with a preview-only mode) and `AnswerView` (the three formats only: `text`, `points`, `steps`). The old `AnswerView` also drew groups and tables, which the new answer model dropped.
- **Learner only:** `MyDecksPage` content, `DeckCard`, `StudySession`, `StudyTopBar`, `AnswerButtons`, `DoneForToday`.
- **Admin:** a Preview button in the card editor that opens `StudyCardView` in preview mode.
- Prop functions end in `Action`. A child that can dispatch reads from Redux by key instead of taking callbacks (`AGENTS.md`).

## Build order

Each piece is tried by hand before the next.

1. **Card view and preview:** `StudyCardView`, `AnswerView` and the admin Preview button. **Built, and the user tried the Preview: looks good** (a phone's safe-area inset is still to check, see "Status").
2. **Scheduler, `studyConfigConst.ts` and `dateTimeStrings`:** pure only, no slice and no UI. **Built** after the algorithm was agreed in plan mode (early credit option A, no time zone, no cap after the goal date). Has 79 tests. Not tried by hand, since there is no UI yet: it is first exercised in pieces 4 and 5. `tsc` is clean.
3. **`getMyDeckCards` and the queue:** the op, slice state (including `queueAsOf` and its four ways of advancing), the `createSelector` merge and `studyQueueLogic`. **Built** (no UI, not tried by hand; the pure logic has tests). See "Status".
4. **`/learn` deck list:** standing, today's counts, pace needed. **Built** (see "Status", piece 4). `NavMenu` renders fine on a phone (user checked). Not tried by hand.
5. **Study screen:** optimistic answers (the `pending` and `rejected` cases, time from `queueAsOf`), hints and the override, done-for-now with its wake-up timer. **Built** (see "Status", pieces 5 and 6). Not tried by hand.
6. **Pacing and "Study 10 more".** **Built** with piece 5: pacing came with piece 4, and the review cap and "Study more" with piece 5. Not tried by hand.

## Documents updated when piece 2 was built

Done: `01_dataRequirements.md` (the select file removed, the cap moved inside the fold, early credit and the local-day note added, the nesting-rule sentence about a derived module importing another, the layout tree with `studyConfigConst.ts`), `00_overview.md` and this file.

## Tests

Not requested yet. When the scheduler, queue and pacing exist they are the logic most worth testing (the scheduler especially, with its early-answer rule). Ask the user then, and read `src/__tests__/testing.readme.md` first.

## Status

**State at the end of the piece 4 to 6 session.** All six pieces are built; none of pieces 4 to 6 is tried by hand end to end, and `tsc` has not been run since piece 3 (the user runs `npx tsc --noEmit` first next time). `/learn` loaded in the user's run log; the study screen has not been seen working. **Fixes made after running the app (all in `studySession/`):** the open hooks load assignments with `force: true` (a `staleTime` made the thunk condition cancel a repeat dispatch, which reads as not fulfilled, so the clock never started and `/learn` hung on "Loading your decks..."; **any hook that waits on `requestStatus` must use `force`**); `selectNextCardAnswerCount` moved below `selectNextCard` (a selector that reads another `const` selector must come after it, or the module throws on import); and `planStudyMore` takes `{ heldBackNewCards, reviews: readonly StudyCardKey[] }` instead of `Pick<StudyQueue, ...>`, with `buildStudyQueue<MyCard>` pinned in `selectStudyQueue` (TS2322). **Not understood:** why TypeScript inferred `StudyQueue<StudyCardKey>` in that selector; check there first if `tsc` reports more. **Open:** the three decisions of mine listed below (only review-phase cards are pulled ahead; relearning answers count against the review cap; the top bar counts learn-ahead as Learn), tests for the new pure files (see `00_overview.md`), and the deferred safe-area inset. The older notes below stay accurate except where they say a piece is "not built".

**Pieces 5 and 6 are built** (not tried by hand, no tests yet, `tsc` not run since piece 3). **Settled with the user:** picture sizes come from `useStoredImages` on the study screen (revisit only if the metadata grows large); the safe-area inset waits until it proves a problem; both pieces were built together. **Piece 5:** the route `learn/assigned/[assignmentKey]/page.tsx`; `StudySession` (mounts `useOpenStudyDeck`, `useQueueClockOnVisible`, `useStoredImages`, and `useQueueWakeUp` with the wake time only while nothing can be studied), `StudyTopBar`, `ActiveStudyCard` (keyed on `cardKey:answerCount`, mints the `reviewKey` in `useState` when first shown, builds the hints) and `DoneForNow`. **Optimistic answers** in `studySessionSlice`: `submitReview.pending` adds the answer with `queueAsOf` as its time (nothing is added while the clock is stopped), `fulfilled` replaces it in place by `reviewKey` (or appends when the key is not found), `rejected` removes it. `useSubmitReview` still moves the clock first, so the answer and the queue share one instant. **Hints:** `describeInterval` (minutes in; `10m`, `3h`, `5d`, `2mo`, `1y`; rounds up a unit when it rounds to the next), `shouldShowHints` (the flag, or `isStudyingAhead`) and `buildAnswerHints` (through `previewOutcomes`, measured from `queueAsOf`). **Piece 6:** the **review cap** (`countReviewsLeftToday`: today's answers on cards first seen on an earlier day count against `reviewsPerDay`; `buildStudyQueue` takes `reviewLimit`, cuts due reviews oldest first, reports `heldBackReviews`, and never cuts learning cards; the deck list applies it too) and **"Study more"** (`studyMoreLogic.ts`, `studyMoreByAssignmentKey` in the slice, session only). `planStudyMore` offers held-back new cards first (up to `studyMoreBatchSize`, as `extraNewCards`, which lapses at midnight), otherwise the soonest review-phase cards not already in the queue (`pulledAhead`: `cardKey` to the `lastReviewedAt` it had when pulled, so answering a card ends its pull with no clock). Pulled cards sit after the due reviews, are exempt from the review cap, and turn the hints on through `isStudyingAhead`. **My decisions, to confirm with the user:** only review-phase cards are pulled ahead; relearning answers of an older card count against the review cap; the top bar counts learn-ahead cards as Learn. **To look at in the browser, at phone width:** a long answer scrolling above the fixed buttons, a cropped picture, the done screen, the hints on a card studied early, and a failed answer coming back. **Not tested:** the pure files named in `00_overview.md`.

**Piece 4 is built** (the `/learn` deck list; not tried by hand, no tests yet, `tsc` not run). Decided with the user: **a light op `getMyDeckProgress`** (`studySession.read`) returns, for every assignment of the caller, `{ assignmentKey, cardKeys, reviews }` (card keys only, no content), because loading every deck's full cards just to count them would be heavy and the day logic must run in the browser. The slice keeps it as `myDeckProgress`, apart from `myDeckCardsByAssignmentKey` and `myReviewsByAssignmentKey` (the study screen's own full loads). `useOpenDeckList` (in `useStudySession.ts`) clears the clock, loads assignments (cached) and progress (`force`), and starts the clock only if both succeed; `useOpenStudyDeck` clears and restarts it the same way, so each screen starts from a fresh instant. **`buildDeckStanding`** (pure, `deckStandingLogic.ts`) gives the card's numbers from the same rules as the study screen: `deriveSchedules`, `planNewCardPace`, `buildStudyQueue` and `findNextAvailableAt`. **Progress bar:** Learned is the review phase, Learning is learning or relearning (a lapsed card is learning again), Not started has no answers. **Today's counts** are the queue's (`todayLearning` includes learn-ahead cards, which the study screen serves when nothing else is due). **Pacing (settled with the user, the part of piece 6 that is done):** `planNewCardPace` takes study days left as today through `goalDate - goalBufferDays` (never less than 1), works the needed pace from the cards unseen **at the start of the day** (unseen now plus first seen today, so the figure does not fall as the learner works and shrink the allowance in use), gives the day's limit as `max(newCardsPerDay, neededPace)`, and gives no pace for no goal date, a goal in the past, or nothing unseen. The `studyQueue` selector now takes its limit from the `newCardPace` selector, so the study screen is paced by the same rule. **Still piece 6:** "Study 10 more", and the review cap (`reviewsPerDay`, unused). **UI:** `learn/page.tsx` (gate on `studySession.read`), `MyDecksContent` (owns the scroll, mounts the visibility listener and the wake-up timer on the soonest waiting card across decks), `DeckCard` (takes only an `assignmentKey`), `StandingBar`, and pure sentences in `learn/_lib/deckCardWording.ts`. **The Study button links to `/learn/assigned/[assignmentKey]`, which is piece 5, so it is a dead link until then.** A deck with no cards shows a disabled "No cards yet", and a deck with nothing available shows a soft "Done for now" that still links to the study screen. **The generic queue functions:** `buildStudyQueue`, `pickNextCard`, `findNextAvailableAt`, `StudyQueue` and `NextStudyCard` take any `{ cardKey }`, so the list passes bare keys and the study screen passes whole cards (the default type parameter is `MyCard`, so the existing tests are unchanged). **Not tested:** `deckStandingLogic`, `studyPacingLogic`, `buildMyDeckProgress` and `deckCardWording` are pure and easy to test; ask the user.

**Build piece 1 is built and was tried by the user (looks good).** What was built: `learn/_lib/studyCardFace.ts` (`StudyCardFace`, what a card view needs, so a saved card and an unsaved draft both fit), `learn/_lib/studyKeys.ts` (`studyKeyAction`, pure: Space or Enter reveals, 1 is "I Missed", 2 is "I Knew It", ignored with a modifier, a key repeat, or while typing; Space and Enter are left to a focused button), `learn/_components/AnswerView.tsx` (text, points, steps), `AnswerButtons.tsx` (56px buttons, an optional "Show in ..." hint line from `AnswerHints | null`; **nothing passes hints yet, piece 5 wires `STUDY_CONFIG.display.showIntervalHints` and `isStudyingAhead`**) and `StudyCardView.tsx` (a column that fills its parent's height: the card scrolls and the buttons sit in a bottom bar padded for the phone's safe area). `StudyCardView` takes `onAnswerAction: ((outcome) => void) | null`, and **null means preview**: the buttons are drawn but inert, the shortcuts are off, and the answer can be hidden again. On the admin side, `cardDraft.ts` gained `faceFromDraft` and `isDraftPreviewable`, there is a new `CardPreviewDialog` (a phone-sized frame, `max-w-sm`, `80dvh`), and `CardFormDialog` has a **Preview** button that is enabled once there is a prompt and an answer. **To look at in the browser, at phone width:** a long answer scrolls while the bottom bar stays put; a cropped picture, and one still waiting in the paste queue, look right; the buttons clear a phone's home bar (`safe-area-inset-bottom` only works if the page's viewport allows it: `src/app/layout.tsx` sets no `viewport`/`viewportFit`, so on a notched iPhone the inset may be 0; check it in piece 4 or 5 when a real learner page exists, and add `viewportFit: "cover"` to a `viewport` export if needed). **Not tested:** `studyKeyAction` and the two draft helpers are pure and easy to test.

**Piece 1 was tried by the user and looks good.** Decisions 1 to 17 are settled.

**Piece 2 is built** (pure code, no UI; it has tests, see below, and `tsc` is clean). `studyConfigConst.ts`, `dateTimeStrings.ts` and the seven files of `cardSchedules/` (see "Data and logic" and `00_overview.md` for the list). Decided with the user: early credit option A, no time zone concept (device-local days), no goal-date cap once the goal date has arrived, `firstReviewedAt` kept, the nested config name confirmed. Things piece 3 should know: `deriveSchedules({ answers, goalDate, config: STUDY_CONFIG.scheduling })` returns `Record<cardKey, CardSchedule>` and a new card has **no entry**; the answers need no pre-sorting (the fold sorts by `reviewedAt`, stably); `previewOutcomes({ cardKey, schedule, asOf, goalDate, config })` returns the schedule after each outcome, and the hint is `minutesBetween(asOf, dueAt)` of that, through `describeInterval` in piece 5; `isDue`, `isDueWithin` and `isStudyingAhead` take `now` as an ISO string (`queueAsOf`); `scheduleStep` and `stepProgression` are two files only because of an edit size limit, so they may be merged. The scheduler's behaviors (early credit, the cap, lapse and relearning paths, fold ordering) are tested, with dates built in local time so they pass in any zone.

**Piece 2 has tests** (79, all passing, also with `TZ=UTC` and `TZ=Pacific/Auckland`): `src/__tests__/lib/primatives/dates/dateTimeStrings.test.ts` and `src/__tests__/studyDecks/studySections/studyCards/cardSchedules/` (`scheduleStep.learning|review|lapse`, `goalDateCap`, `deriveSchedules` and `.history`, `previewOutcomes`, `scheduleTiming`, and `cardScheduleTestHelpers.ts`). New builder `src/_builders/makeCardSchedule.ts`. The helpers write the scheduling numbers out and do not read `STUDY_CONFIG`, so tuning the real config never changes a test. Keep test dates between April and October (no daylight-saving change).

**Piece 3 is built** (no UI, not tried by hand, `tsc` is clean). **Its pure logic has 32 tests** in `src/__tests__/studyDecks/studySession/` (`studyQueueLogic.groups|order|newCards|clock` and `studySessionLogic.toMyCard`), plus the builder `src/_builders/makeMyCard.ts`. The whole suite passes (1,094 tests), and the study tests pass with `TZ` set to UTC, America/Chicago and Pacific/Auckland. **Not tested:** the slice, the selectors, the hooks and the route (the testing guide puts them out of scope). What exists, all in `src/app/studyDecks/studySession/`:
- **Op `getMyDeckCards`** (`studySession.read`, params `{ assignmentKey }`): refused unless the assignment is the caller's; returns the deck's cards through `orderCardsForStudy` (the sections are read on the server only, to order the cards, and none of their data is sent) and `toMyCard` in `studySessionLogic.ts`, which copies field by field (`cardKey`, `prompt`, `answer`, `note`, `image`) so a card field added later is not sent to every learner by accident. Type `MyCard` in `StudySessionTypes.ts`, with `StudyQueue`, `NextStudyCard` and `StudyCardKind` (`learning` | `review` | `new` | `learnAhead`).
- **`studyQueueLogic.ts` (pure):** `buildStudyQueue({ cards, schedules, asOf, newCardLimit, config })` returns `learning`, `reviews`, `newCards`, `learnAhead` and `heldBackNewCards`. Rules: a due learning card is never cut by a limit; a review that is not due is not in the queue at all (working ahead is "Study 10 more", piece 6); new cards get `newCardLimit` minus the cards whose `firstReviewedAt` is on `asOf`'s local day (so the limit is "cards first seen today", which is also what the deck card counts in piece 4); a learning card due later but within `learnAheadMinutes` goes to `learnAhead` and is shown only when nothing else is available. `pickNextCard` is learning, review, new, learn-ahead. `findNextAvailableAt` is when a card not in the queue will enter it (a review at its due time, a learning card at its due time minus the learn-ahead minutes), mirroring `buildStudyQueue`. `advanceQueueClock` never goes backwards and never starts a stopped clock. `computeWakeDelayMs` turns a wake-up instant into a timer delay, with a margin, or null when nothing waits or the wait is too long for a timer.
- **Slice:** `myDeckCardsByAssignmentKey`, **`queueAsOf`** (null until a deck is open) and three reducers: `queueClockCleared`, `queueClockStarted(iso)`, `queueClockAdvanced(iso)`. The instant is always passed in by the caller, so no reducer reads the time. Deleting an assignment drops its cards, and deleting a card (matcher entity `studyCard`) removes it from every loaded deck.
- **Selectors** (`createSelector`, called `select(state, assignmentKey)`): `myAssignment`, `myDeckCards`, `schedules` (the fold, with the assignment's `goalDate`), `studyQueue`, `nextCard` and `nextAvailableAt`. The last three are **null until the clock has started**, so a screen renders nothing for a deck until it is decided. `STUDY_CONFIG.session.newCardsPerDay` is the limit for now; piece 6 replaces it with the paced figure.
- **Hooks:** `useOpenStudyDeck(assignmentKey)` in `useStudySession.ts` (replaces `useMyReviews`, which nothing used) loads cards and answers fresh plus the assignment list (cached, for the goal date), then starts the clock only when both loads succeed; on a failure the clock stays stopped. `useSubmitReview` now advances the clock before dispatching the answer. `useStudyQueueClock.ts` has `useQueueClockOnVisible()` and `useQueueWakeUp({ wakeAt })`, the other two decision points; piece 5 mounts them.

Things pieces 4 and 5 must know: the clock is stopped (null) until the deck loads, and `useOpenStudyDeck` is the only thing that starts it, so the deck list in piece 4 needs the same cards-and-answers loads for every assignment to show standing and today's counts (a per-assignment load, or a lighter op: decide there). `getMyReviews` still ships every answer (a deck's whole history, about 5,000 rows for 500 cards was the guess). **Picture sizes are still open:** `CroppedPicture` reads `storedImageSelect.docByKey`, which is filled by the `storedImage` `getAll` (every picture's metadata, needing `storedImage.read`, which the assignment grant gives the learner). Metadata is small, so the simplest path is to call `useStoredImages` on the study screen; the alternative (returning each card's picture size from `getMyDeckCards`) is cleaner if the picture count grows. Decide in piece 5, when the screen is looked at in a browser.

Open items, to settle in the piece that needs them: picture sizes for a learner (5, see above), the exact "study days left" and the review cap (6), and `NavMenu` on a phone (4). Closed: the clock (decision 16), the early-answer credit, the `CardSchedule` fields, the nested config name.

