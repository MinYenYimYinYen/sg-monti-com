import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import type { ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import type {
  MyCard,
  MyDeckAssignment,
  MyDeckProgress,
  MyReview,
} from "@/app/studyDecks/studySession/StudySessionTypes";

/**
 * Groups what the deck list needs by assignment: the keys of the cards of its deck, and the answers
 * given on it, in the order they arrive (the route sorts them oldest first). Built field by field,
 * so nothing but the keys leaves a card and nothing but the answer leaves a review.
 */
export function buildMyDeckProgress({
  assignments,
  cards,
  reviews,
}: {
  assignments: Pick<DeckAssignmentDoc, "assignmentKey" | "deckKey">[];
  cards: Pick<StudyCardDoc, "cardKey" | "deckKey">[];
  reviews: Pick<ReviewLogDoc, "assignmentKey" | "reviewKey" | "cardKey" | "outcome" | "reviewedAt">[];
}): MyDeckProgress[] {
  const cardKeysByDeckKey = new Map<string, string[]>();
  for (const card of cards) {
    const cardKeys = cardKeysByDeckKey.get(card.deckKey) ?? [];
    cardKeys.push(card.cardKey);
    cardKeysByDeckKey.set(card.deckKey, cardKeys);
  }

  const reviewsByAssignmentKey = new Map<string, MyReview[]>();
  for (const review of reviews) {
    const assignmentReviews = reviewsByAssignmentKey.get(review.assignmentKey) ?? [];
    assignmentReviews.push({
      reviewKey: review.reviewKey,
      cardKey: review.cardKey,
      outcome: review.outcome,
      reviewedAt: review.reviewedAt,
    });
    reviewsByAssignmentKey.set(review.assignmentKey, assignmentReviews);
  }

  return assignments.map((assignment) => ({
    assignmentKey: assignment.assignmentKey,
    cardKeys: [...(cardKeysByDeckKey.get(assignment.deckKey) ?? [])],
    reviews: reviewsByAssignmentKey.get(assignment.assignmentKey) ?? [],
  }));
}

/** How many answers were given on the local day `day`, and how many of them were "I Knew It". */
export function summarizeAnswersOn({
  answers,
  day,
}: {
  answers: readonly Pick<MyReview, "outcome" | "reviewedAt">[];
  day: string;
}): { answered: number; knew: number } {
  let answered = 0;
  let knew = 0;
  for (const answer of answers) {
    if (dateTimeStrings.dayOf(answer.reviewedAt) !== day) continue;
    answered += 1;
    if (answer.outcome === "knew") knew += 1;
  }
  return { answered, knew };
}

/** True when the deck has cards and every one is in the review phase (a lapsed card is not learned again until it graduates). */
export function isEveryCardLearned({
  cards,
  schedules,
}: {
  cards: readonly Pick<MyCard, "cardKey">[];
  schedules: Record<string, Pick<CardSchedule, "phase">>;
}): boolean {
  return cards.length > 0 && cards.every((card) => schedules[card.cardKey]?.phase === "review");
}

/**
 * The part of a card a learner receives. It is built field by field, not by deleting some, so a
 * field added to the card later is not sent to every learner until someone decides it should be.
 * `image` is copied too, so the result shares nothing with the stored document.
 */
export function toMyCard(card: Pick<StudyCardDoc, "cardKey" | "prompt" | "answer" | "note" | "image">): MyCard {
  return {
    cardKey: card.cardKey,
    prompt: card.prompt,
    answer: card.answer,
    note: card.note,
    image: card.image === null ? null : { imageKey: card.image.imageKey, crop: card.image.crop === null ? null : { ...card.image.crop } },
  };
}

/**
 * Joins a user's assignments with their decks, oldest assignment first. An assignment whose deck
 * is missing is left out rather than shown half empty: a deck delete removes its assignments, so
 * that only happens in the instant between the two reads.
 */
export function buildMyAssignments({
  assignments,
  decks,
}: {
  assignments: Pick<DeckAssignmentDoc, "assignmentKey" | "deckKey" | "goalDate" | "createdAt">[];
  decks: Pick<StudyDeckDoc, "deckKey" | "title" | "description">[];
}): MyDeckAssignment[] {
  const deckByKey = new Map(decks.map((deck) => [deck.deckKey, deck] as const));
  return [...assignments]
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt))
    .flatMap((assignment) => {
      const deck = deckByKey.get(assignment.deckKey);
      if (!deck) return [];
      return [
        {
          assignmentKey: assignment.assignmentKey,
          deckKey: assignment.deckKey,
          title: deck.title,
          description: deck.description,
          goalDate: assignment.goalDate,
        },
      ];
    });
}
