import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import type {
  StudyCardKey,
  StudyMorePlan,
  StudyMoreState,
  StudyMoreUpdate,
} from "@/app/studyDecks/studySession/StudySessionTypes";

// "Study more": when nothing else can be studied now, the learner may ask for another batch. New
// cards come first if any are held back by today's limit, otherwise the review cards scheduled
// soonest are pulled forward. Pure: the caller passes the queue and the schedules.

/** What "Study more" has added when nothing has been. Shared, so a selector gives one reference. */
export const NO_STUDY_MORE: StudyMoreState = { day: "", extraNewCards: 0, pulledAhead: {} };

/**
 * What one press of "Study more" would do, or null when there is nothing more to study. Only review
 * cards are pulled forward: a learning card is minutes from due anyway, and learn-ahead already
 * shows one that is close. The candidates are the review cards the queue does not already hold,
 * which includes reviews due now that the review limit kept out.
 */
export function planStudyMore({
  queue,
  cards,
  schedules,
  batchSize,
}: {
  queue: { heldBackNewCards: number; reviews: readonly StudyCardKey[] };
  cards: readonly StudyCardKey[];
  schedules: Record<string, CardSchedule>;
  batchSize: number;
}): StudyMorePlan | null {
  if (queue.heldBackNewCards > 0) {
    return { kind: "newCards", count: Math.min(batchSize, queue.heldBackNewCards) };
  }

  const inQueue = new Set(queue.reviews.map((card) => card.cardKey));
  const candidates = cards.flatMap((card) => {
    const schedule = schedules[card.cardKey];
    if (!schedule || schedule.phase !== "review" || inQueue.has(card.cardKey)) return [];
    return [{ cardKey: card.cardKey, dueAt: schedule.dueAt }];
  });
  candidates.sort((first, second) => (first.dueAt < second.dueAt ? -1 : first.dueAt > second.dueAt ? 1 : 0));

  const cardKeys = candidates.slice(0, batchSize).map((candidate) => candidate.cardKey);
  return cardKeys.length === 0 ? null : { kind: "workAhead", cardKeys };
}

/**
 * The plan as plain data for the slice. A pulled card is recorded with the `lastReviewedAt` it has
 * now, which is what lets the queue tell later that it has been answered.
 */
export function buildStudyMoreUpdate({
  assignmentKey,
  plan,
  schedules,
  day,
}: {
  assignmentKey: string;
  plan: StudyMorePlan;
  schedules: Record<string, CardSchedule>;
  day: string;
}): StudyMoreUpdate {
  if (plan.kind === "newCards") return { assignmentKey, day, extraNewCards: plan.count, pulledAhead: {} };

  const pulledAhead: Record<string, string> = {};
  for (const cardKey of plan.cardKeys) {
    const schedule = schedules[cardKey];
    if (schedule) pulledAhead[cardKey] = schedule.lastReviewedAt;
  }
  return { assignmentKey, day, extraNewCards: 0, pulledAhead };
}

/** Adds one press to what is already there. The extra new-card allowance restarts on a new day. */
export function mergeStudyMore({
  current,
  update,
}: {
  current: StudyMoreState | undefined;
  update: Pick<StudyMoreUpdate, "day" | "extraNewCards" | "pulledAhead">;
}): StudyMoreState {
  const previousExtra = current !== undefined && current.day === update.day ? current.extraNewCards : 0;
  return {
    day: update.day,
    extraNewCards: previousExtra + update.extraNewCards,
    pulledAhead: { ...(current?.pulledAhead ?? {}), ...update.pulledAhead },
  };
}

/** The extra new cards that count on `day`: none once the day it was added on has passed. */
export function extraNewCardsOn({ studyMore, day }: { studyMore: StudyMoreState; day: string }): number {
  return studyMore.day === day ? studyMore.extraNewCards : 0;
}
