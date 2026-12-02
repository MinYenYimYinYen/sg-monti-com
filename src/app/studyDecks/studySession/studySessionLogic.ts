import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";
import type { MyDeckAssignment } from "@/app/studyDecks/studySession/StudySessionTypes";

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
