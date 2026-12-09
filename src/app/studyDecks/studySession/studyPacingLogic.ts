import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import type { MyReview, StudyCardKey } from "@/app/studyDecks/studySession/StudySessionTypes";
import { dateRanges, dateStrings } from "@/lib/primatives/dates/dateStrings";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// How many new cards a learner is given a day. Pure: the caller passes the deck's cards, their
// schedules and the frozen clock, and nothing here reads the time.
//
// The default is `newCardsPerDay`. A goal date can need more than that, so the allowance rises to
// the pace the goal needs and never falls below the default: a learner who must do 26 a day can
// finish, and one who needs 6 is not throttled.

/** The two config values pacing reads: the default pace, and the goal-date buffer from the scheduler. */
export type PacingConfig = Pick<StudyConfig["session"], "newCardsPerDay"> &
  Pick<StudyConfig["scheduling"], "goalBufferDays">;

export type NewCardPace = {
  /** New cards a day needed to finish by the goal date, or null when no goal date applies. */
  neededPace: number | null;
  /** How many new cards a learner may see today in all, the ones already seen today included. */
  newCardLimit: number;
};

/**
 * The work days (Mon–Fri) a learner has to see every unseen card: today through the last day the
 * goal-date cap allows, which is `goalBufferDays` before the goal (a card is not due later than
 * that, so every card comes up once more before the goal). Weekends are not counted, as employees
 * study on work days. Never less than 1, so a goal that is today or the day after tomorrow still
 * gets a pace.
 */
export function countStudyDaysLeft({
  today,
  goalDate,
  goalBufferDays,
}: {
  today: string;
  goalDate: string;
  goalBufferDays: number;
}): number {
  const lastStudyDay = dateStrings.subDays(goalDate, goalBufferDays);
  return Math.max(1, dateRanges.countWeekdays({ min: today, max: lastStudyDay }));
}

/** How many of the cards were first answered on the local day `day`. Those are the ones today's allowance has used. */
export function countFirstSeenOn({
  cards,
  schedules,
  day,
}: {
  cards: readonly StudyCardKey[];
  schedules: Record<string, CardSchedule>;
  day: string;
}): number {
  let count = 0;
  for (const card of cards) {
    const schedule = schedules[card.cardKey];
    if (schedule && dateTimeStrings.dayOf(schedule.firstReviewedAt) === day) count += 1;
  }
  return count;
}

/**
 * How many reviews are left of today's review limit. An answer counts as a review when it is on a
 * card first seen on an earlier day, so a new card's learning steps do not use the limit. That also
 * counts a lapsed card's relearning steps, which is accepted: they are review work too.
 */
export function countReviewsLeftToday({
  answers,
  schedules,
  day,
  reviewsPerDay,
}: {
  answers: readonly Pick<MyReview, "cardKey" | "reviewedAt">[];
  schedules: Record<string, CardSchedule>;
  day: string;
  reviewsPerDay: number;
}): number {
  let answeredToday = 0;
  for (const answer of answers) {
    if (dateTimeStrings.dayOf(answer.reviewedAt) !== day) continue;
    const schedule = schedules[answer.cardKey];
    if (schedule && dateTimeStrings.dayOf(schedule.firstReviewedAt) !== day) answeredToday += 1;
  }
  return Math.max(0, reviewsPerDay - answeredToday);
}

/**
 * Today's new-card allowance and the pace the goal date needs. The pace is worked from the cards
 * that were unseen when the day began (the unseen ones plus those first seen today), so it does not
 * fall as the learner works through today's cards and shrink the allowance they are still using.
 * With no goal date, a goal in the past, or nothing unseen at the start of the day, there is no
 * needed pace and the allowance is the default.
 */
export function planNewCardPace({
  cards,
  schedules,
  asOf,
  goalDate,
  config,
}: {
  cards: readonly StudyCardKey[];
  schedules: Record<string, CardSchedule>;
  asOf: string;
  goalDate: string | null;
  config: PacingConfig;
}): NewCardPace {
  const today = dateTimeStrings.dayOf(asOf);
  const unseenNow = cards.filter((card) => !schedules[card.cardKey]).length;
  const unseenAtDayStart = unseenNow + countFirstSeenOn({ cards, schedules, day: today });

  const hasPace = goalDate !== null && goalDate >= today && unseenAtDayStart > 0;
  const neededPace = hasPace
    ? Math.ceil(unseenAtDayStart / countStudyDaysLeft({ today, goalDate, goalBufferDays: config.goalBufferDays }))
    : null;

  return { neededPace, newCardLimit: Math.max(config.newCardsPerDay, neededPace ?? 0) };
}
