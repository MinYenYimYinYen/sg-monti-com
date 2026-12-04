import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { isDue, isDueWithin } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleTiming";
import type { NextStudyCard, StudyCardKey, StudyQueue } from "@/app/studyDecks/studySession/StudySessionTypes";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// Which card a learner sees next. Pure: the caller passes the cards, their schedules and the one
// frozen clock (`queueAsOf`), and nothing here reads the time. The schedules come from
// `deriveSchedules`, so a card with no entry in them is new.
//
// The functions are generic over the card, because they only read its `cardKey`: the study screen
// passes whole cards, and the deck list passes bare keys (it only counts).

type SessionConfig = StudyConfig["session"];
type Schedules = Record<string, CardSchedule>;
type ScheduledCard<TCard extends StudyCardKey> = { card: TCard; dueAt: string };

/**
 * True for a review card the learner chose to study early ("Study more"). The map holds the
 * `lastReviewedAt` the card had when it was pulled, so answering it (which moves `lastReviewedAt`)
 * ends the pull with no clock involved.
 */
function isPulledAhead({
  schedule,
  pulledAhead,
}: {
  schedule: CardSchedule;
  pulledAhead: Record<string, string>;
}): boolean {
  return pulledAhead[schedule.cardKey] === schedule.lastReviewedAt;
}

function compareDueAt<TCard extends StudyCardKey>(first: ScheduledCard<TCard>, second: ScheduledCard<TCard>): number {
  if (first.dueAt === second.dueAt) return 0;
  return first.dueAt < second.dueAt ? -1 : 1;
}

/** Oldest due first. The sort is stable, so cards due at the same instant keep the order of the deck. */
function cardsOldestDueFirst<TCard extends StudyCardKey>(scheduledCards: ScheduledCard<TCard>[]): TCard[] {
  return scheduledCards.sort(compareDueAt).map((scheduledCard) => scheduledCard.card);
}

/**
 * Splits the deck into what can be studied at `asOf`. A learning card is mid-steps, so one that has
 * come due is never cut by a limit: its steps are minutes long and waiting loses the benefit. New
 * cards get what is left of today's allowance after the cards already first seen today. Reviews due
 * now are cut to `reviewLimit`, oldest due first. A review that is not due yet is not here at all,
 * unless the learner pulled it ahead (`pulledAhead`), which also lifts the review limit for it.
 *
 * Both allowances are passed in, not read from the config, so pacing can raise the new-card one for
 * a goal date and "Study more" can raise it for the day. `reviewLimit` and `pulledAhead` default to
 * no limit and nothing pulled.
 */
export function buildStudyQueue<TCard extends StudyCardKey>({
  cards,
  schedules,
  asOf,
  newCardLimit,
  reviewLimit = Number.POSITIVE_INFINITY,
  pulledAhead = {},
  config,
}: {
  cards: readonly TCard[];
  schedules: Schedules;
  asOf: string;
  newCardLimit: number;
  reviewLimit?: number;
  pulledAhead?: Record<string, string>;
  config: Pick<SessionConfig, "learnAheadMinutes">;
}): StudyQueue<TCard> {
  const today = dateTimeStrings.dayOf(asOf);
  const learning: ScheduledCard<TCard>[] = [];
  const dueReviews: ScheduledCard<TCard>[] = [];
  const pulledReviews: ScheduledCard<TCard>[] = [];
  const learnAhead: ScheduledCard<TCard>[] = [];
  const unseen: TCard[] = [];
  let newCardsSeenToday = 0;

  for (const card of cards) {
    const schedule = schedules[card.cardKey];
    if (!schedule) {
      unseen.push(card);
      continue;
    }
    if (dateTimeStrings.dayOf(schedule.firstReviewedAt) === today) newCardsSeenToday += 1;

    const scheduledCard = { card, dueAt: schedule.dueAt };
    if (schedule.phase === "review") {
      if (isPulledAhead({ schedule, pulledAhead })) pulledReviews.push(scheduledCard);
      else if (isDue({ schedule, now: asOf })) dueReviews.push(scheduledCard);
    } else if (isDue({ schedule, now: asOf })) {
      learning.push(scheduledCard);
    } else if (isDueWithin({ schedule, now: asOf, minutes: config.learnAheadMinutes })) {
      learnAhead.push(scheduledCard);
    }
  }

  const newCardsLeft = Math.max(0, newCardLimit - newCardsSeenToday);
  const orderedDueReviews = cardsOldestDueFirst(dueReviews);
  const reviewsWithinLimit = orderedDueReviews.slice(0, Math.max(0, reviewLimit));
  return {
    learning: cardsOldestDueFirst(learning),
    reviews: [...reviewsWithinLimit, ...cardsOldestDueFirst(pulledReviews)],
    newCards: unseen.slice(0, newCardsLeft),
    learnAhead: cardsOldestDueFirst(learnAhead),
    heldBackNewCards: Math.max(0, unseen.length - newCardsLeft),
    heldBackReviews: orderedDueReviews.length - reviewsWithinLimit.length,
  };
}

/**
 * The next card: learning cards first (their steps are minutes, so waiting loses the benefit), then
 * reviews, then new cards, and only when nothing else is available a learning card from the
 * learn-ahead window, as Anki does. Null when nothing can be studied now.
 */
export function pickNextCard<TCard extends StudyCardKey>(queue: StudyQueue<TCard>): NextStudyCard<TCard> | null {
  const learning = queue.learning[0];
  if (learning) return { card: learning, kind: "learning" };
  const review = queue.reviews[0];
  if (review) return { card: review, kind: "review" };
  const newCard = queue.newCards[0];
  if (newCard) return { card: newCard, kind: "new" };
  const ahead = queue.learnAhead[0];
  if (ahead) return { card: ahead, kind: "learnAhead" };
  return null;
}

/**
 * The instant a card not in the queue now will enter it, for "done for now" and the wake-up timer:
 * a review when it falls due, a learning card when it comes within the learn-ahead window. Null when
 * nothing is waiting. The two rules mirror `buildStudyQueue`, so a card is never both in the queue
 * and the answer to this: a pulled-ahead review is already in the queue, so it is skipped.
 */
export function findNextAvailableAt({
  cards,
  schedules,
  asOf,
  pulledAhead = {},
  config,
}: {
  cards: readonly StudyCardKey[];
  schedules: Schedules;
  asOf: string;
  pulledAhead?: Record<string, string>;
  config: Pick<SessionConfig, "learnAheadMinutes">;
}): string | null {
  let soonest: string | null = null;
  for (const card of cards) {
    const schedule = schedules[card.cardKey];
    if (!schedule) continue;
    if (schedule.phase === "review" && isPulledAhead({ schedule, pulledAhead })) continue;
    const availableAt =
      schedule.phase === "review"
        ? schedule.dueAt
        : dateTimeStrings.addMinutes({ instant: schedule.dueAt, minutes: -config.learnAheadMinutes });
    if (dateTimeStrings.isAtOrBefore({ instant: availableAt, limit: asOf })) continue;
    if (soonest === null || dateTimeStrings.isAtOrBefore({ instant: availableAt, limit: soonest })) {
      soonest = availableAt;
    }
  }
  return soonest;
}

/**
 * How long to wait before the clock should move to `wakeAt`, in milliseconds, or null when there is
 * nothing to wait for or the wait is longer than a timer can hold (the tab coming back moves the
 * clock then). The margin keeps the timer from firing a moment early, which would leave the card
 * just out of the queue with nothing to wake it again.
 */
export function computeWakeDelayMs({
  wakeAt,
  now,
  marginMs,
  maxDelayMs,
}: {
  wakeAt: string | null;
  now: string;
  marginMs: number;
  maxDelayMs: number;
}): number | null {
  if (wakeAt === null) return null;
  const waitMs = Math.max(0, dateTimeStrings.minutesBetween({ from: now, to: wakeAt }) * 60 * 1000);
  const delayMs = Math.ceil(waitMs) + marginMs;
  return delayMs > maxDelayMs ? null : delayMs;
}

/**
 * What the frozen clock should read after a decision point (an answer, the tab coming back). It
 * never moves backwards, and it never starts a clock that is not running: a clock still null means
 * the session has not finished loading, and starting it would show a deck as untouched.
 */
export function advanceQueueClock({ current, proposed }: { current: string | null; proposed: string }): string | null {
  if (current === null) return null;
  return dateTimeStrings.isAtOrBefore({ instant: proposed, limit: current }) ? current : proposed;
}
