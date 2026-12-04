import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

/** A card with no schedule is new, and a new card is always available. */
export function isDue({ schedule, now }: { schedule: Pick<CardSchedule, "dueAt"> | null; now: string }): boolean {
  if (schedule === null) return true;
  return dateTimeStrings.isAtOrBefore({ instant: schedule.dueAt, limit: now });
}

/** Due now, or within `minutes` from now. Learn-ahead uses it for a learning card due a little later. */
export function isDueWithin({
  schedule,
  now,
  minutes,
}: {
  schedule: Pick<CardSchedule, "dueAt"> | null;
  now: string;
  minutes: number;
}): boolean {
  if (schedule === null) return true;
  return dateTimeStrings.isAtOrBefore({
    instant: schedule.dueAt,
    limit: dateTimeStrings.addMinutes({ instant: now, minutes }),
  });
}

/**
 * True for a review-phase card shown before it is due. Learning cards shown by learn-ahead and new
 * cards are not "ahead": a new card has no schedule to be ahead of, and a missed card coming back
 * early is routine. It reads the card's own schedule, so it holds after a reload.
 */
export function isStudyingAhead({
  schedule,
  now,
}: {
  schedule: Pick<CardSchedule, "phase" | "dueAt"> | null;
  now: string;
}): boolean {
  if (schedule === null || schedule.phase !== "review") return false;
  return !dateTimeStrings.isAtOrBefore({ instant: schedule.dueAt, limit: now });
}
