# Assignment and reporting UX (step 5)

Built in one stretch with the user, steps 5, 5a and 5b together. **Status: built, tried by hand by the user, `npx tsc --noEmit` clean, tests declined.** Decisions are settled; "Build log" at the end is what was built. The screens are in `src/app/learn/admin/` (read "agTest" as "learn" when a doc names a route).

## Decisions (all settled with the user)

| # | Decision |
|---|---|
| 1 | A learner is a user with a `saId`. The learner list is a screen-shaped select file (`learn/admin/learnerSelect.ts`) that joins `authSelect.users` with `employeeSelect.employees` on `employee.employeeId === user.saId`. A kiosk has a made-up saId, so the inner join drops it. The join through `employeeSelect.employees` is accepted: its inputs rarely change here. |
| 2 | Auth got a select file (`auth/authSelect.ts`) like every other feature, and a `getAllUsers` op returning `User[]` with no password hash, gated by a new `users.read` (group `siteAdmin`). `useUsers()` loads it. |
| 3 | **Assigning a deck gives the learner study access**, on the server, inside `deckAssignments.save` (new key only): `STUDY_LEARNER_CAPABILITIES` = `studySession.read`, `studySession.write`, `storedImage.read`, through `grantDirectCapabilities` (the same rules as the Users screen). The no-escalation guard stays: **a manager must hold those three themselves**, or the assignment is refused before anything changes, with a message naming what is missing. Superusers are skipped. Unassigning never revokes. |
| 4 | A replacement ("Start fresh") needs `deckAssignments.delete` as well as `write`, enforced on the server, because it deletes the old progress. |
| 5 | The Assignments screen is **by learner**. Inactive employees are hidden unless they still hold an assignment. |
| 6 | The report is `studyProgress.read` (group `studyDecks`), a derived module `studyDecks/studyProgress/`. v1 shows **counts only, no verdict**: last answered, answers in the last 7 days, cards seen of the deck's card count, share of knew, goal date. Mature, due and on-track wait for `cardSchedules` (step 7). |
| 7 | Names come from the client-side learner join, so the report carries `userName` only. |

## Screens

`learn/admin` has three tabs, each shown only to a user who can open it (`visibleTabs`): **Decks**, **Assignments** (`deckAssignments.read` + `users.read` + `employees.read`, nested `GatedPanel`s) and **Progress** (`studyProgress.read` + the same three). `useAssignmentsDeps` loads users, employees and assignments, called only from the Assignments and Progress workspaces, inside their gates.

- **Assignments:** learners (search, deck count) on the left; the selected learner's decks on the right, each with an editable goal date (own Save), **Start fresh** and Unassign; an "Assign a deck" form listing only decks they lack. One dialog (`AssignmentRemoveDialog`) serves unassign and start fresh, reading `removalReview` (which now carries the pending `replacement`). `SaveNotice` says when access was granted.
- **Progress:** a deck picker, then a table, people who have never answered first, then those away longest. `getDeckProgress` adds the answers up in the database (`$group` on `assignmentKey`), never row by row. "Last 7 days" is a rolling window, so no time zone can move a boundary.

## Things to know

- The learner's own session is stale after the grant: a user who held nothing is pending and needs "check again" or a fresh login.
- A deleted user takes their history with them, so the report covers current employees only. No exam result is recorded.
- Privacy: whether to tell learners that managers can see their progress is the user's policy call, not made here.
- The pure helpers have **no tests** (the user declined): `joinLearners`, `decksAvailableToAssign`, `findLiveAssignment`, `isGoalDateInPast`, `parseGoalDateInput`, `describeGoalDate`, `describeGrantedAccess`, `describeMissingLearnerAccess`, `matchesLearnerSearch`, `visibleTabs`, `buildProgressRows`, `recentWindowStart`, `wholeDaysBetween`, `describeLastAnswered`, `knewPercent`.
- `userCapabilities.listUsers` (a `UserSummary` list for the permission screens, gated by `userCapabilities.read`) now overlaps with `getAllUsers`. It was left alone on purpose, and is on the cleanup list.
- A learner who was just granted access still sees their old pending screen until they use "check again" or sign in again, and the Users screen's cached holdings for them are stale until it reloads. The save notice says so for the first.

## Build log

Newest concerns first within each group. Paths are under `src/app` unless they start with `src/`.

**Auth (a prerequisite the user asked for first)**
- `auth/authSelect.ts` is new and holds every auth selector; the `selectors:` block and the `authSelect` export are gone from `auth/authSlice.ts`. 33 importers changed their import line only.
- `getAllUsers` in `auth/_types/AuthContract.ts` and `auth/api/route.ts` (`users.read`, an explicit field copy: `userName`, `firstName`, `lastName`, `email`, `saId`, `isSuperUser`, `isKiosk`). The slice holds `users`, keeps it current on `createUser` and `deleteUser`, and clears it on logout (a shared device must not keep everyone's email). `auth/_hooks/useUsers.ts` loads it, with `USERS_LIST_STALE_MS` in `authConst.ts`.
- `users` (`read`) in `src/permission/groups/siteAdmin.ts`.

**Granting study access**
- `permission/userCapabilities/api/grantDirectCapabilities.ts` is the one place the rules live (manageable target, held capabilities skipped, no escalation). `addDirect` in `permission/userCapabilities/api/route.ts` now uses it, and `notPermitted` moved to `assignmentHelpers.ts` to be shared.
- `studyDecks/deckAssignments/deckAssignmentConst.ts` (`STUDY_LEARNER_CAPABILITIES`), `deckAssignmentLogic.ts` (`describeMissingLearnerAccess`), `DeckAssignmentTypes.ts` (`grantedCapabilities`, `AssignmentReplacement`, `DeckAssignmentRemovalReview`, `DeckAssignmentSaveNotice`) and `api/route.ts` (`save`: the grant after validation and before the old assignment is deleted, and `assertCapability(can.deckAssignments.delete)` when it replaces).

**The screens (`learn/admin/`)**
- `layout.tsx`: three gated tabs through `_lib/visibleTabs.ts`. `assignments/page.tsx` and `progress/page.tsx` nest `GatedPanel`s.
- `useAssignmentsDeps.ts` (users, employees, assignments), `learnerSelect.ts`, `_lib/joinLearners.ts`, `_lib/learnerTypes.ts`.
- Assignments: `AssignmentsWorkspace`, `LearnerList`, `LearnerAssignments`, `AssignmentRow`, `AssignDeckForm`, `AssignmentRemoveDialog`, `SaveNotice`, with `_lib/assignmentScreenLogic.ts`.
- Progress: `ProgressWorkspace`, `ProgressReport`, with `_lib/progressScreenLogic.ts`.
- `studyDecks/deckAssignments/`: `useDeckAssignmentActions.ts` (actions only), `useDeckAssignments.ts` (load plus those actions), `useDeckAssignmentRemoval.ts` (`startRemoval` takes `{ assignmentKey, replacement }`), the slice (`removalStarted` with a replacement, `saveNoticeDismissed`, `saveNotice`) and `deckAssignmentSelect.ts` (`saveNotice`).

**The report (`studyDecks/studyProgress/`)**
- A derived module: `StudyProgressTypes.ts`, `studyProgressConst.ts`, `studyProgressLogic.ts` (`buildProgressRows`, `recentWindowStart`), `studyProgressSchema.ts`, `api/StudyProgressContract.ts`, `api/route.ts` (`getDeckProgress`: a `$match` on the deck's assignment keys and a `$group` per assignment, then the card count), the slice (drops removed assignments and decks through the deletion matcher), `studyProgressSelect.ts`, `useStudyProgress.ts`. The reducer is registered in `src/store/reducers/index.ts`.
- `studyProgress` (`read`) in `src/permission/groups/studyDecks.ts`.

**For the user**
- Bundles (a reminder, not code): a manager needs `deckAssignments.read|write|delete`, `studyProgress.read`, `users.read`, `employees.read`, `studyDecks.*`, `studyCards.*`, `storedImage.read|write`, **and** `studySession.read|write`. A student needs `studySession.read|write` and `storedImage.read`.