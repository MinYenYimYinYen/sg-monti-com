import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * What the database adds up for one assignment's answers. `lastAnsweredAt` is an ISO instant, and
 * an assignment with no answers has no aggregate at all, so it never appears here with zeros.
 */
export type ReviewAggregate = {
  assignmentKey: string;
  answerCount: number;
  knewCount: number;
  recentAnswerCount: number;
  lastAnsweredAt: string;
  cardsSeen: number;
};

/**
 * One learner's progress on a deck, for the manager's report. A derived read model: nothing here is
 * stored. It carries the login (`userName`) and no name, because the screen labels people through
 * the same learner join as the Assignments tab. Standing on a card (due, mature) is not here: it is
 * derived from the answers by the scheduler, which is not built yet.
 *
 * `daysSinceLastAnswer` counts whole days to the moment the report was made, and is null when the
 * learner has never answered.
 */
export type AssignmentProgress = Pick<DeckAssignmentDoc, "assignmentKey" | "userName" | "goalDate"> & {
  answerCount: number;
  knewCount: number;
  recentAnswerCount: number;
  cardsSeen: number;
  lastAnsweredAt: string | null;
  daysSinceLastAnswer: number | null;
};

/**
 * The report for one deck, a snapshot at `generatedAt`. `cardCount` is counted when it is made, so
 * it is not the stale figure the deck list shows. `rows` is already in the order to show: people who
 * have not studied first.
 */
export type DeckProgressReport = {
  deckKey: string;
  generatedAt: string;
  cardCount: number;
  rows: AssignmentProgress[];
};
