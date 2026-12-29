import { countStudyDaysLeft } from "@/app/studyDecks/studySession/studyPacingLogic";

/** When a learner last answered, in words for a table cell: "Never", "Today", "1 day ago", "9 days ago". */
export function describeLastAnswered(daysSinceLastAnswer: number | null): string {
  if (daysSinceLastAnswer === null) return "Never";
  if (daysSinceLastAnswer === 0) return "Today";
  return daysSinceLastAnswer === 1 ? "1 day ago" : `${daysSinceLastAnswer} days ago`;
}

/** The share of answers that were "knew it", as a whole percent, or null when there are no answers to judge. */
export function knewPercent({ knewCount, answerCount }: { knewCount: number; answerCount: number }): number | null {
  if (answerCount === 0) return null;
  return Math.round((knewCount / answerCount) * 100);
}

/** "12 of 40": how many of the deck's cards the learner has seen at least once. */
export function describeCardsSeen({ cardsSeen, cardCount }: { cardsSeen: number; cardCount: number }): string {
  return `${cardsSeen} of ${cardCount}`;
}

/**
 * The new cards a day a learner needs to see every card by their goal date, or null when there is no
 * goal date, it has passed, or no card is unseen. Worked the same way as the learner's own pace.
 */
export function neededPerDay({
  cardCount,
  cardsSeen,
  goalDate,
  today,
  goalBufferDays,
}: {
  cardCount: number;
  cardsSeen: number;
  goalDate: string | null;
  today: string;
  goalBufferDays: number;
}): number | null {
  const unseen = cardCount - cardsSeen;
  if (goalDate === null || goalDate < today || unseen <= 0) return null;
  return Math.ceil(unseen / countStudyDaysLeft({ today, goalDate, goalBufferDays }));
}

/** "6 / day", or an empty cell when there is no pace to show. */
export function describeNeededPerDay(needed: number | null): string {
  return needed === null ? "" : `${needed} / day`;
}
