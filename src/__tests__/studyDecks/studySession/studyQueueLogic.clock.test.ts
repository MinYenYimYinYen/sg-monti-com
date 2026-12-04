import { describe, expect, it } from "vitest";
import { makeCardSchedule } from "@/_builders/makeCardSchedule";
import { makeMyCard } from "@/_builders/makeMyCard";
import {
  advanceQueueClock,
  buildStudyQueue,
  computeWakeDelayMs,
  findNextAvailableAt,
} from "@/app/studyDecks/studySession/studyQueueLogic";
import { localInstant } from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

const asOf = localInstant({ day: 10, hour: 9 });
const config = { learnAheadMinutes: 20 };

describe("findNextAvailableAt", () => {
  it("gives null for a deck with no cards waiting", () => {
    const neverSeen = makeMyCard();
    expect(findNextAvailableAt({ cards: [neverSeen], schedules: {}, asOf, config })).toBeNull();
    expect(findNextAvailableAt({ cards: [], schedules: {}, asOf, config })).toBeNull();
  });

  it("gives a review's due time", () => {
    const card = makeMyCard();
    const dueAt = localInstant({ day: 14 });
    const schedules = { [card.cardKey]: makeCardSchedule({ cardKey: card.cardKey, phase: "review", dueAt }) };
    expect(findNextAvailableAt({ cards: [card], schedules, asOf, config })).toBe(dueAt);
  });

  it("gives a learning card's due time less the learn-ahead window, because that is when it is offered", () => {
    const card = makeMyCard();
    const schedules = {
      [card.cardKey]: makeCardSchedule({
        cardKey: card.cardKey,
        phase: "learning",
        dueAt: localInstant({ day: 10, hour: 10 }),
      }),
    };
    expect(findNextAvailableAt({ cards: [card], schedules, asOf, config })).toBe(
      localInstant({ day: 10, hour: 9, minute: 40 }),
    );
  });

  it("gives the soonest of several", () => {
    const [review, learning] = [makeMyCard(), makeMyCard()];
    const schedules = {
      [review.cardKey]: makeCardSchedule({ cardKey: review.cardKey, phase: "review", dueAt: localInstant({ day: 14 }) }),
      [learning.cardKey]: makeCardSchedule({
        cardKey: learning.cardKey,
        phase: "learning",
        dueAt: localInstant({ day: 10, hour: 12 }),
      }),
    };
    expect(findNextAvailableAt({ cards: [review, learning], schedules, asOf, config })).toBe(
      localInstant({ day: 10, hour: 11, minute: 40 }),
    );
  });

  it("ignores a card that is already available, because it is in the queue", () => {
    const [dueReview, laterReview] = [makeMyCard(), makeMyCard()];
    const schedules = {
      [dueReview.cardKey]: makeCardSchedule({ cardKey: dueReview.cardKey, phase: "review", dueAt: localInstant({ day: 9 }) }),
      [laterReview.cardKey]: makeCardSchedule({ cardKey: laterReview.cardKey, phase: "review", dueAt: localInstant({ day: 20 }) }),
    };
    expect(findNextAvailableAt({ cards: [dueReview, laterReview], schedules, asOf, config })).toBe(localInstant({ day: 20 }));
  });

  it("never names a card that buildStudyQueue already offers", () => {
    const card = makeMyCard();
    const schedules = {
      [card.cardKey]: makeCardSchedule({
        cardKey: card.cardKey,
        phase: "learning",
        dueAt: localInstant({ day: 10, hour: 9, minute: 15 }),
      }),
    };
    const queue = buildStudyQueue({ cards: [card], schedules, asOf, newCardLimit: 20, config });
    expect(queue.learnAhead).toEqual([card]);
    expect(findNextAvailableAt({ cards: [card], schedules, asOf, config })).toBeNull();
  });

  it("ignores a schedule whose card is not in the deck", () => {
    const schedules = {
      removed: makeCardSchedule({ cardKey: "removed", phase: "review", dueAt: localInstant({ day: 14 }) }),
    };
    expect(findNextAvailableAt({ cards: [makeMyCard()], schedules, asOf, config })).toBeNull();
  });
});

describe("advanceQueueClock", () => {
  const earlier = localInstant({ day: 10, hour: 9 });
  const later = localInstant({ day: 10, hour: 9, minute: 5 });

  it("moves the clock forward", () => {
    expect(advanceQueueClock({ current: earlier, proposed: later })).toBe(later);
  });

  it("never moves it backwards", () => {
    expect(advanceQueueClock({ current: later, proposed: earlier })).toBe(later);
  });

  it("keeps the same instant", () => {
    expect(advanceQueueClock({ current: earlier, proposed: earlier })).toBe(earlier);
  });

  it("never starts a stopped clock, because the deck has not loaded", () => {
    expect(advanceQueueClock({ current: null, proposed: later })).toBeNull();
  });
});

describe("computeWakeDelayMs", () => {
  const now = localInstant({ day: 10, hour: 9 });
  const base = { now, marginMs: 1000, maxDelayMs: 2_147_483_647 };

  it("gives null when nothing is waiting", () => {
    expect(computeWakeDelayMs({ ...base, wakeAt: null })).toBeNull();
  });

  it("waits the time until the wake-up plus the margin", () => {
    const wakeAt = localInstant({ day: 10, hour: 9, minute: 10 });
    expect(computeWakeDelayMs({ ...base, wakeAt })).toBe(10 * 60 * 1000 + 1000);
  });

  it("waits only the margin when the wake-up is now or already past", () => {
    expect(computeWakeDelayMs({ ...base, wakeAt: now })).toBe(1000);
    expect(computeWakeDelayMs({ ...base, wakeAt: localInstant({ day: 10, hour: 8 }) })).toBe(1000);
  });

  it("gives null when the wait is longer than a timer can hold", () => {
    const wakeAt = localInstant({ month: 8, day: 10, hour: 9 });
    expect(computeWakeDelayMs({ ...base, wakeAt })).toBeNull();
  });

  it("uses the limit it is given, and allows a wait that just fits", () => {
    const wakeAt = localInstant({ day: 10, hour: 9, minute: 1 });
    expect(computeWakeDelayMs({ ...base, wakeAt, maxDelayMs: 61_000 })).toBe(61_000);
    expect(computeWakeDelayMs({ ...base, wakeAt, maxDelayMs: 60_999 })).toBeNull();
  });
});
