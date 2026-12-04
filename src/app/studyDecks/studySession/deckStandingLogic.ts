import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import { deriveSchedules } from "@/app/studyDecks/studySections/studyCards/cardSchedules/deriveSchedules";
import type { DeckStanding, MyDeckProgress } from "@/app/studyDecks/studySession/StudySessionTypes";
import { countReviewsLeftToday, planNewCardPace } from "@/app/studyDecks/studySession/studyPacingLogic";
import { buildStudyQueue, findNextAvailableAt, pickNextCard } from "@/app/studyDecks/studySession/studyQueueLogic";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// What the deck list shows for one assignment. Pure, and built from the same rules the study screen
// uses (`deriveSchedules`, `planNewCardPace`, `buildStudyQueue`), so the counts on a deck's card are
// the cards the study screen will serve.

/**
 * Where a learner stands on one assignment at `asOf`. A card in the review phase is learned, a card
 * in the learning or relearning phase is learning (a lapsed card is learning again), and a card with
 * no answers is not started.
 */
export function buildDeckStanding({
  progress,
  goalDate,
  asOf,
  config,
}: {
  progress: MyDeckProgress;
  goalDate: string | null;
  asOf: string;
  config: Pick<StudyConfig, "scheduling" | "session">;
}): DeckStanding {
  const cards = progress.cardKeys.map((cardKey) => ({ cardKey }));
  const schedules = deriveSchedules({ answers: progress.reviews, goalDate, config: config.scheduling });

  let learned = 0;
  let learning = 0;
  for (const card of cards) {
    const schedule = schedules[card.cardKey];
    if (!schedule) continue;
    if (schedule.phase === "review") learned += 1;
    else learning += 1;
  }
  const notStarted = cards.length - learned - learning;

  const pace = planNewCardPace({
    cards,
    schedules,
    asOf,
    goalDate,
    config: { newCardsPerDay: config.session.newCardsPerDay, goalBufferDays: config.scheduling.goalBufferDays },
  });
  const reviewLimit = countReviewsLeftToday({
    answers: progress.reviews,
    schedules,
    day: dateTimeStrings.dayOf(asOf),
    reviewsPerDay: config.session.reviewsPerDay,
  });
  const queue = buildStudyQueue({
    cards,
    schedules,
    asOf,
    newCardLimit: pace.newCardLimit,
    reviewLimit,
    config: config.session,
  });
  const nextAvailableAt = findNextAvailableAt({ cards, schedules, asOf, config: config.session });

  return {
    assignmentKey: progress.assignmentKey,
    totalCards: cards.length,
    notStarted,
    learning,
    learned,
    todayNew: queue.newCards.length,
    // The learn-ahead cards are learning cards due within minutes, which the screen serves when nothing else is.
    todayLearning: queue.learning.length + queue.learnAhead.length,
    todayReview: queue.reviews.length,
    heldBackNewCards: queue.heldBackNewCards,
    heldBackReviews: queue.heldBackReviews,
    canStudyNow: pickNextCard(queue) !== null,
    nextAvailableAt,
    nextAvailableInMinutes:
      nextAvailableAt === null ? null : Math.max(0, dateTimeStrings.minutesBetween({ from: asOf, to: nextAvailableAt })),
    // Nothing is needed once every card has been seen.
    neededPace: notStarted === 0 ? null : pace.neededPace,
  };
}

/**
 * The soonest instant a waiting card becomes available in any deck, for the deck list's wake-up
 * timer. Null when nothing is waiting.
 */
export function findSoonestAvailableAt(standings: readonly Pick<DeckStanding, "nextAvailableAt">[]): string | null {
  let soonest: string | null = null;
  for (const standing of standings) {
    if (standing.nextAvailableAt === null) continue;
    soonest =
      soonest === null
        ? standing.nextAvailableAt
        : dateTimeStrings.earlierOf({ first: soonest, second: standing.nextAvailableAt });
  }
  return soonest;
}
