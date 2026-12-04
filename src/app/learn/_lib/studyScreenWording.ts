import { describeNextCard } from "@/app/learn/_lib/deckCardWording";
import type { StudyCardKind, StudyMorePlan } from "@/app/studyDecks/studySession/StudySessionTypes";

// The sentences on the study screen. Pure, so they are testable without the store.

/** "Answered 24, knew 19." Empty when nothing has been answered today. */
export function describeTodaySummary({ answered, knew }: { answered: number; knew: number }): string {
  if (answered === 0) return "";
  return `Answered ${answered}, knew ${knew}.`;
}

/** The label for the "Study more" button, naming what it will bring: new cards, or cards from further ahead. */
export function describeStudyMoreButton(plan: StudyMorePlan): string {
  if (plan.kind === "newCards") return `Study ${plan.count} more new ${plan.count === 1 ? "card" : "cards"}`;
  return `Study ${plan.cardKeys.length} cards ahead of schedule`;
}

/**
 * The paragraph on the "done for now" screen: why nothing is showing, and when more will. A deck
 * with every card learned says so, because "done for now" would suggest there is more to come today.
 */
export function describeDoneForNow({
  isEveryCardLearned,
  nextAvailableInMinutes,
  heldBackNewCards,
  heldBackReviews,
}: {
  isEveryCardLearned: boolean;
  nextAvailableInMinutes: number | null;
  heldBackNewCards: number;
  heldBackReviews: number;
}): string[] {
  const sentences: string[] = [];
  if (nextAvailableInMinutes !== null) sentences.push(`${describeNextCard(nextAvailableInMinutes)}.`);
  if (heldBackNewCards > 0) {
    sentences.push(
      `${heldBackNewCards} new ${heldBackNewCards === 1 ? "card is" : "cards are"} waiting, because today's new-card limit is reached.`,
    );
  }
  if (heldBackReviews > 0) {
    sentences.push(
      `${heldBackReviews} ${heldBackReviews === 1 ? "review is" : "reviews are"} waiting, because today's review limit is reached.`,
    );
  }
  if (isEveryCardLearned) {
    sentences.unshift("You've learned every card. Cards come back for review as they fall due.");
  }
  return sentences;
}

/** The name of a card's kind on the top bar's counts. */
export function describeKind(kind: StudyCardKind): "New" | "Learning" | "Review" {
  if (kind === "new") return "New";
  if (kind === "review") return "Review";
  return "Learning";
}
