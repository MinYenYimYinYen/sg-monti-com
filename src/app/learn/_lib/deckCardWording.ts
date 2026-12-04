import { format, parseISO } from "date-fns";
import { dateRanges } from "@/lib/primatives/dates/dateStrings";
import type { DeckStanding } from "@/app/studyDecks/studySession/StudySessionTypes";

// The sentences on a learner's deck card. Pure: plain inputs and strings out, so they are testable
// without the store. A learner never sees sections, so nothing here names one.

function pluralize({ count, singular, plural }: { count: number; singular: string; plural: string }): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * "Goal: Mar 3 (41 days)". `goalDate` and `today` are calendar days (`yyyy-MM-dd`). Empty when
 * there is no goal date, so the card shows nothing about one.
 */
export function describeGoalLine({ goalDate, today }: { goalDate: string | null; today: string }): string {
  if (goalDate === null) return "";
  const days = dateRanges.calendarDaysBetween(today, goalDate);
  const day = format(parseISO(goalDate), "MMM d");
  if (days === 0) return `Goal: ${day} (today)`;
  if (days > 0) return `Goal: ${day} (${pluralize({ count: days, singular: "day", plural: "days" })})`;
  return `Goal: ${day} (${pluralize({ count: -days, singular: "day", plural: "days" })} ago)`;
}

/** True when the goal day has passed, so the card can mark it. */
export function isGoalPast({ goalDate, today }: { goalDate: string | null; today: string }): boolean {
  return goalDate !== null && goalDate < today;
}

/** "38 of 120 learned". */
export function describeLearnedCount({ learned, totalCards }: Pick<DeckStanding, "learned" | "totalCards">): string {
  return `${learned} of ${totalCards} learned`;
}

/** "Needed pace: about 6 new cards a day", or empty when no pace applies. */
export function describeNeededPace(neededPace: number | null): string {
  if (neededPace === null) return "";
  return `Needed pace: about ${pluralize({ count: neededPace, singular: "new card", plural: "new cards" })} a day`;
}

/** "12 new · 3 learning · 9 to review": what today's session holds. */
export function describeTodayCounts({
  todayNew,
  todayLearning,
  todayReview,
}: Pick<DeckStanding, "todayNew" | "todayLearning" | "todayReview">): string {
  return `${todayNew} new · ${todayLearning} learning · ${todayReview} to review`;
}

/**
 * When the next waiting card comes back, as a sentence: "Next card in about 8 minutes". Rounds first,
 * so 59.6 minutes reads as an hour and not as "60 minutes".
 */
export function describeNextCard(minutes: number): string {
  const roundedMinutes = Math.round(minutes);
  if (roundedMinutes < 1) return "Next card in less than a minute";
  if (roundedMinutes < 60) {
    return `Next card in about ${pluralize({ count: roundedMinutes, singular: "minute", plural: "minutes" })}`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Next card in about ${pluralize({ count: hours, singular: "hour", plural: "hours" })}`;
  const days = Math.round(minutes / (60 * 24));
  return `Next card in about ${pluralize({ count: days, singular: "day", plural: "days" })}`;
}

/**
 * The line under a deck's counts when it is not ready to study: why, and when it will be. Empty when
 * the deck can be studied now.
 */
export function describeWhyWaiting({
  canStudyNow,
  totalCards,
  notStarted,
  learning,
  heldBackNewCards,
  nextAvailableInMinutes,
}: Pick<
  DeckStanding,
  "canStudyNow" | "totalCards" | "notStarted" | "learning" | "heldBackNewCards" | "nextAvailableInMinutes"
>): string {
  if (canStudyNow) return "";
  if (totalCards === 0) return "This deck has no cards yet.";
  const parts: string[] = [];
  if (nextAvailableInMinutes !== null) parts.push(describeNextCard(nextAvailableInMinutes));
  if (heldBackNewCards > 0) {
    parts.push(
      `${pluralize({ count: heldBackNewCards, singular: "new card is", plural: "new cards are" })} waiting for tomorrow`,
    );
  }
  if (parts.length === 0 && notStarted === 0 && learning === 0) return "You've learned every card.";
  return parts.join(". ");
}
