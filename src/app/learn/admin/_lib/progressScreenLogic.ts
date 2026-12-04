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
