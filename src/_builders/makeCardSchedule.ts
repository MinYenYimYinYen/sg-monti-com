import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";

/**
 * Defaults to a review card on a 10-day interval at the starting ease, last answered at noon UTC on
 * 2026-06-01 and due ten days later. A test that cares about a moment, or about how far a card has
 * come, states it: the defaults are only a valid card, not a scenario.
 */
export function makeCardSchedule(overrides: Partial<CardSchedule> = {}): CardSchedule {
  return {
    cardKey: "card-1",
    phase: "review",
    stepIndex: 0,
    intervalDays: 10,
    easeFactor: 2.5,
    lapses: 0,
    firstReviewedAt: "2026-06-01T12:00:00.000Z",
    lastReviewedAt: "2026-06-01T12:00:00.000Z",
    dueAt: "2026-06-11T12:00:00.000Z",
    ...overrides,
  };
}
