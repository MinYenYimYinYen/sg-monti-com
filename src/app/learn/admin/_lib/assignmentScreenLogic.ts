import { dateRanges, dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";

/**
 * The decks a learner does not have yet, for the assign form. A deck they already have is offered
 * as "start fresh" on its own row instead, so it is not listed twice.
 */
export function decksAvailableToAssign({
  decks,
  learnerAssignments,
}: {
  decks: readonly StudyDeckDoc[];
  learnerAssignments: readonly Pick<DeckAssignmentDoc, "deckKey">[];
}): StudyDeckDoc[] {
  const assignedDeckKeys = new Set(learnerAssignments.map((assignment) => assignment.deckKey));
  return decks.filter((deck) => !assignedDeckKeys.has(deck.deckKey));
}

/** The assignment a learner already has of a deck, or null. There is at most one live assignment per user and deck. */
export function findLiveAssignment({
  learnerAssignments,
  deckKey,
}: {
  learnerAssignments: readonly DeckAssignmentDoc[];
  deckKey: string;
}): DeckAssignmentDoc | null {
  return learnerAssignments.find((assignment) => assignment.deckKey === deckKey) ?? null;
}

/**
 * True when a goal date (`yyyy-MM-dd`) is before `today`. A past goal is allowed, because a manager
 * may record one after the fact, but the screen warns, since pacing toward it is impossible.
 * `today` is passed in so the rule is testable.
 */
export function isGoalDateInPast({ goalDate, today }: { goalDate: string | null; today: string }): boolean {
  if (goalDate === null) return false;
  return goalDate < today;
}

/**
 * What the goal-date field holds, as the `DatePicker` reports it: an empty string means no goal.
 * Anything else that is not a real day is treated as no change by the caller, so this returns
 * `undefined` for it.
 */
export function parseGoalDateInput(value: string): string | null | undefined {
  if (value === "") return null;
  return dateStrings.isDateString(value) ? value : undefined;
}

/** "3 days left", "due today", "2 days past": the goal date in words, or an empty string for none. */
export function describeGoalDate({ goalDate, today }: { goalDate: string | null; today: string }): string {
  if (goalDate === null) return "";
  const days = dateRanges.calendarDaysBetween(today, goalDate);
  if (days === 0) return "due today";
  if (days > 0) return days === 1 ? "1 day left" : `${days} days left`;
  const past = -days;
  return past === 1 ? "1 day past" : `${past} days past`;
}

/** "Luke Holker": how a person is named on these screens. */
export function describeLearnerName({ firstName, lastName }: { firstName: string; lastName: string }): string {
  return `${firstName} ${lastName}`.trim();
}

/** Case-insensitive match on name or login. An empty search matches everyone. */
export function matchesLearnerSearch({
  user,
  search,
}: {
  user: { userName: string; firstName: string; lastName: string };
  search: string;
}): boolean {
  const needle = search.trim().toLowerCase();
  if (needle === "") return true;
  return [describeLearnerName(user), user.userName].some((field) => field.toLowerCase().includes(needle));
}

/** The sentence shown after a save that gave the learner study access. Empty when nothing was granted. */
export function describeGrantedAccess({
  learnerName,
  grantedCapabilities,
}: {
  learnerName: string;
  grantedCapabilities: readonly string[];
}): string {
  if (grantedCapabilities.length === 0) return "";
  return `${learnerName} was also given study access (${grantedCapabilities.join(", ")}). They may need to use "check again" on the pending screen, or sign in again, before it shows.`;
}
