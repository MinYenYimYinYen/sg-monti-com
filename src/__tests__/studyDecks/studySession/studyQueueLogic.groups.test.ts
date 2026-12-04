import { describe, expect, it } from "vitest";
import { makeCardSchedule } from "@/_builders/makeCardSchedule";
import { makeMyCard } from "@/_builders/makeMyCard";
import { buildStudyQueue } from "@/app/studyDecks/studySession/studyQueueLogic";
import { localInstant } from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

// "Now" is June 10 at 9:00. The learn-ahead window is 20 minutes.
const asOf = localInstant({ day: 10, hour: 9 });
const config = { learnAheadMinutes: 20 };

function minutesFromNow(minutes: number): string {
  return localInstant({ day: 10, hour: 9, minute: minutes });
}

describe("buildStudyQueue: groups", () => {
  it("puts a card with no schedule among the new cards", () => {
    const card = makeMyCard();
    const queue = buildStudyQueue({ cards: [card], schedules: {}, asOf, newCardLimit: 20, config });
    expect(queue.newCards).toEqual([card]);
    expect(queue.learning).toEqual([]);
    expect(queue.reviews).toEqual([]);
  });

  it("puts a due review card among the reviews, and leaves out one that is not due", () => {
    const due = makeMyCard();
    const notDue = makeMyCard();
    const schedules = {
      [due.cardKey]: makeCardSchedule({ cardKey: due.cardKey, phase: "review", dueAt: localInstant({ day: 9 }) }),
      [notDue.cardKey]: makeCardSchedule({ cardKey: notDue.cardKey, phase: "review", dueAt: localInstant({ day: 11 }) }),
    };
    const queue = buildStudyQueue({ cards: [due, notDue], schedules, asOf, newCardLimit: 20, config });
    expect(queue.reviews).toEqual([due]);
    expect(queue.learnAhead).toEqual([]);
  });

  it("treats a review due at exactly this moment as due", () => {
    const card = makeMyCard();
    const schedules = { [card.cardKey]: makeCardSchedule({ cardKey: card.cardKey, phase: "review", dueAt: asOf }) };
    expect(buildStudyQueue({ cards: [card], schedules, asOf, newCardLimit: 20, config }).reviews).toEqual([card]);
  });

  it("puts a due learning or relearning card among the learning cards", () => {
    const learning = makeMyCard();
    const relearning = makeMyCard();
    const schedules = {
      [learning.cardKey]: makeCardSchedule({ cardKey: learning.cardKey, phase: "learning", dueAt: minutesFromNow(-1) }),
      [relearning.cardKey]: makeCardSchedule({ cardKey: relearning.cardKey, phase: "relearning", dueAt: minutesFromNow(0) }),
    };
    const queue = buildStudyQueue({ cards: [learning, relearning], schedules, asOf, newCardLimit: 20, config });
    expect(queue.learning).toEqual([learning, relearning]);
  });

  it("puts a learning card due within the window into learn-ahead, and leaves out one beyond it", () => {
    const soon = makeMyCard();
    const atEdge = makeMyCard();
    const later = makeMyCard();
    const schedules = {
      [soon.cardKey]: makeCardSchedule({ cardKey: soon.cardKey, phase: "learning", dueAt: minutesFromNow(10) }),
      [atEdge.cardKey]: makeCardSchedule({ cardKey: atEdge.cardKey, phase: "learning", dueAt: minutesFromNow(20) }),
      [later.cardKey]: makeCardSchedule({ cardKey: later.cardKey, phase: "learning", dueAt: minutesFromNow(21) }),
    };
    const queue = buildStudyQueue({ cards: [later, atEdge, soon], schedules, asOf, newCardLimit: 20, config });
    expect(queue.learnAhead).toEqual([soon, atEdge]);
    expect(queue.learning).toEqual([]);
  });

  it("never lets a review into learn-ahead, however soon it is due", () => {
    const card = makeMyCard();
    const schedules = {
      [card.cardKey]: makeCardSchedule({ cardKey: card.cardKey, phase: "review", dueAt: minutesFromNow(5) }),
    };
    const queue = buildStudyQueue({ cards: [card], schedules, asOf, newCardLimit: 20, config });
    expect(queue.reviews).toEqual([]);
    expect(queue.learnAhead).toEqual([]);
  });

  it("uses the configured learn-ahead window", () => {
    const card = makeMyCard();
    const schedules = {
      [card.cardKey]: makeCardSchedule({ cardKey: card.cardKey, phase: "learning", dueAt: minutesFromNow(10) }),
    };
    const queue = buildStudyQueue({ cards: [card], schedules, asOf, newCardLimit: 20, config: { learnAheadMinutes: 5 } });
    expect(queue.learnAhead).toEqual([]);
  });
});
