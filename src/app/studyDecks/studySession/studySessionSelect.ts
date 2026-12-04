import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";
import { STUDY_CONFIG } from "@/app/studyDecks/studyConfigConst";
import { deriveSchedules } from "@/app/studyDecks/studySections/studyCards/cardSchedules/deriveSchedules";
import type { DeckStanding, MyCard, MyReview } from "@/app/studyDecks/studySession/StudySessionTypes";
import { buildDeckStanding, findSoonestAvailableAt } from "@/app/studyDecks/studySession/deckStandingLogic";
import {
  extraNewCardsOn,
  NO_STUDY_MORE,
  planStudyMore,
} from "@/app/studyDecks/studySession/studyMoreLogic";
import { countReviewsLeftToday, planNewCardPace } from "@/app/studyDecks/studySession/studyPacingLogic";
import { isEveryCardLearned, summarizeAnswersOn } from "@/app/studyDecks/studySession/studySessionLogic";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  buildStudyQueue,
  findNextAvailableAt,
  pickNextCard,
} from "@/app/studyDecks/studySession/studyQueueLogic";

// The selectors only merge what the slice holds (cards, answers, the assignment's goal date and the
// frozen clock). The rules are the pure functions they call: the fold in `cardSchedules`, and the
// queue in `studyQueueLogic`. An answer lands in the slice and everything below re-runs, which is
// accepted (see 04_LearnerUXPlan.md, decision 15).
//
// A selector that takes an `assignmentKey` is called `select(state, assignmentKey)`.

// One shared empty list each, so a deck that is not loaded gives the same reference every time and
// the memoized selectors below do not recompute on every call.
const NO_REVIEWS: MyReview[] = [];
const NO_CARDS: MyCard[] = [];

const NO_STANDINGS: DeckStanding[] = [];

const selectMyAssignments = (state: AppState) => state.studySession.myAssignments;
const selectMyDeckProgress = (state: AppState) => state.studySession.myDeckProgress;
const selectMyReviewsByAssignmentKey = (state: AppState) => state.studySession.myReviewsByAssignmentKey;
const selectQueueAsOf = (state: AppState) => state.studySession.queueAsOf;

const selectAssignmentKey = (_state: AppState, assignmentKey: string) => assignmentKey;

const selectMyReviews = (state: AppState, assignmentKey: string) =>
  state.studySession.myReviewsByAssignmentKey[assignmentKey] ?? NO_REVIEWS;

const selectMyDeckCards = (state: AppState, assignmentKey: string) =>
  state.studySession.myDeckCardsByAssignmentKey[assignmentKey] ?? NO_CARDS;

const selectMyAssignment = createSelector(
  [selectMyAssignments, selectAssignmentKey],
  (assignments, assignmentKey) => assignments.find((assignment) => assignment.assignmentKey === assignmentKey) ?? null,
);

const selectGoalDate = (state: AppState, assignmentKey: string) =>
  selectMyAssignment(state, assignmentKey)?.goalDate ?? null;

/** Where each answered card of the assignment stands. A card with no answers has no entry: it is new. */
const selectSchedules = createSelector([selectMyReviews, selectGoalDate], (reviews, goalDate) =>
  deriveSchedules({ answers: reviews, goalDate, config: STUDY_CONFIG.scheduling }),
);

/** What "Study more" has added to the assignment this session. */
const selectStudyMore = (state: AppState, assignmentKey: string) =>
  state.studySession.studyMoreByAssignmentKey[assignmentKey] ?? NO_STUDY_MORE;

/**
 * Today's new-card allowance for an open deck, and the pace its goal date needs. The allowance is
 * the default, raised when the goal date needs more, plus what "Study more" has added today. Null
 * until the clock has started.
 */
const selectNewCardPace = createSelector(
  [selectMyDeckCards, selectSchedules, selectQueueAsOf, selectGoalDate, selectStudyMore],
  (cards, schedules, asOf, goalDate, studyMore) => {
    if (asOf === null) return null;
    const pace = planNewCardPace({
      cards,
      schedules,
      asOf,
      goalDate,
      config: {
        newCardsPerDay: STUDY_CONFIG.session.newCardsPerDay,
        goalBufferDays: STUDY_CONFIG.scheduling.goalBufferDays,
      },
    });
    const extra = extraNewCardsOn({ studyMore, day: dateTimeStrings.dayOf(asOf) });
    return { neededPace: pace.neededPace, newCardLimit: pace.newCardLimit + extra };
  },
);

/** How many reviews are left of today's review limit. Null until the clock has started. */
const selectReviewsLeftToday = createSelector(
  [selectMyReviews, selectSchedules, selectQueueAsOf],
  (reviews, schedules, asOf) =>
    asOf === null
      ? null
      : countReviewsLeftToday({
          answers: reviews,
          schedules,
          day: dateTimeStrings.dayOf(asOf),
          reviewsPerDay: STUDY_CONFIG.session.reviewsPerDay,
        }),
);

/** What can be studied at the clock's instant. Null until the deck has loaded and the clock has started. */
const selectStudyQueue = createSelector(
  [selectMyDeckCards, selectSchedules, selectQueueAsOf, selectNewCardPace, selectReviewsLeftToday, selectStudyMore],
  (cards, schedules, asOf, pace, reviewsLeft, studyMore) =>
    asOf === null || pace === null || reviewsLeft === null
      ? null
      : buildStudyQueue<MyCard>({
          cards,
          schedules,
          asOf,
          newCardLimit: pace.newCardLimit,
          reviewLimit: reviewsLeft,
          pulledAhead: studyMore.pulledAhead,
          config: STUDY_CONFIG.session,
        }),
);

/** What one press of "Study more" would do now, or null when there is nothing more (or no clock yet). */
const selectStudyMorePlan = createSelector(
  [selectStudyQueue, selectMyDeckCards, selectSchedules],
  (queue, cards, schedules) =>
    queue === null
      ? null
      : planStudyMore({ queue, cards, schedules, batchSize: STUDY_CONFIG.session.studyMoreBatchSize }),
);

/** The answers given today on the assignment, and how many were "I Knew It", for "done for now". */
const selectTodaySummary = createSelector([selectMyReviews, selectQueueAsOf], (reviews, asOf) =>
  asOf === null ? { answered: 0, knew: 0 } : summarizeAnswersOn({ answers: reviews, day: dateTimeStrings.dayOf(asOf) }),
);

/** True when every card of the deck is learned (in the review phase). */
const selectIsEveryCardLearned = createSelector([selectMyDeckCards, selectSchedules], (cards, schedules) =>
  isEveryCardLearned({ cards, schedules }),
);

/** The card to show next and why, or null when nothing can be studied now (or the clock has not started). */
const selectNextCard = createSelector([selectStudyQueue], (queue) => (queue === null ? null : pickNextCard(queue)));

/**
 * How many times the card on screen has been answered. The study screen keys the card on it, so the
 * card starts fresh (answer hidden, a new answer key) after every answer, even when the same card
 * comes straight back. It counts answers and not times, so the server's row replacing the optimistic
 * one does not change it. It must stay below `selectNextCard`, which it reads: a `const` read before
 * its line runs throws when the module loads.
 */
const selectNextCardAnswerCount = createSelector([selectNextCard, selectMyReviews], (next, reviews) =>
  next === null ? 0 : reviews.filter((review) => review.cardKey === next.card.cardKey).length,
);

/** When a card not in the queue now will enter it, for "done for now" and the wake-up timer. */
const selectNextAvailableAt = createSelector(
  [selectMyDeckCards, selectSchedules, selectQueueAsOf, selectStudyMore],
  (cards, schedules, asOf, studyMore) =>
    asOf === null
      ? null
      : findNextAvailableAt({
          cards,
          schedules,
          asOf,
          pulledAhead: studyMore.pulledAhead,
          config: STUDY_CONFIG.session,
        }),
);

/**
 * Where the learner stands on each assignment, in the order the assignments come (oldest first), for
 * the deck list. An assignment whose progress has not loaded is left out. Empty until the clock has
 * started, so the list renders nothing for a deck until it is decided.
 */
const selectDeckStandings = createSelector(
  [selectMyAssignments, selectMyDeckProgress, selectQueueAsOf],
  (assignments, deckProgress, asOf) => {
    if (asOf === null) return NO_STANDINGS;
    const progressByAssignmentKey = new Map(deckProgress.map((progress) => [progress.assignmentKey, progress] as const));
    return assignments.flatMap((assignment) => {
      const progress = progressByAssignmentKey.get(assignment.assignmentKey);
      if (!progress) return [];
      return [buildDeckStanding({ progress, goalDate: assignment.goalDate, asOf, config: STUDY_CONFIG })];
    });
  },
);

/** The soonest instant a waiting card comes back in any deck, for the deck list's wake-up timer. */
const selectSoonestAvailableAt = createSelector([selectDeckStandings], (standings) =>
  findSoonestAvailableAt(standings),
);

export const studySessionSelect = {
  myAssignments: selectMyAssignments,
  myDeckProgress: selectMyDeckProgress,
  deckStandings: selectDeckStandings,
  soonestAvailableAt: selectSoonestAvailableAt,
  newCardPace: selectNewCardPace,
  studyMore: selectStudyMore,
  studyMorePlan: selectStudyMorePlan,
  todaySummary: selectTodaySummary,
  isEveryCardLearned: selectIsEveryCardLearned,
  nextCardAnswerCount: selectNextCardAnswerCount,
  myAssignment: selectMyAssignment,
  myReviewsByAssignmentKey: selectMyReviewsByAssignmentKey,
  myDeckCards: selectMyDeckCards,
  queueAsOf: selectQueueAsOf,
  schedules: selectSchedules,
  studyQueue: selectStudyQueue,
  nextCard: selectNextCard,
  nextAvailableAt: selectNextAvailableAt,
};
