import { describe, expect, it } from "vitest";
import { makeCardSchedule } from "@/_builders/makeCardSchedule";
import { makeMyCard } from "@/_builders/makeMyCard";
import { buildStudyQueue, pickNextCard } from "@/app/studyDecks/studySession/studyQueueLogic";
import type { StudyQueue } from "@/app/studyDecks/studySession/StudySessionTypes";
import { localInstant } from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

const asOf = localInstant({ day: 10, hour: 9 });
const config = { learnAheadMinutes: 20 };

function reviewSchedule({ cardKey, dueAt }: { cardKey: string; dueAt: string }) {
  return makeCardSchedule({ cardKey, phase: "review", dueAt });
}

describe("buildStudyQueue: order", () => {
  it("orders review cards oldest due first", () => {
    const [first, second, third] = [makeMyCard(), makeMyCard(), makeMyCard()];
    const schedules = {
      [first.cardKey]: reviewSchedule({ cardKey: first.cardKey, dueAt: localInstant({ day: 9 }) }),
      [second.cardKey]: reviewSchedule({ cardKey: second.cardKey, dueAt: localInstant({ day: 5 }) }),
      [third.cardKey]: reviewSchedule({ cardKey: third.cardKey, dueAt: localInstant({ day: 7 }) }),
    };
    const queue = buildStudyQueue({ cards: [first, second, third], schedules, asOf, newCardLimit: 20, config });
    expect(queue.reviews).toEqual([second, third, first]);
  });

  it("keeps the deck's order for cards due at the same instant", () => {
    const [first, second] = [makeMyCard(), makeMyCard()];
    const dueAt = localInstant({ day: 9 });
    const schedules = {
      [first.cardKey]: reviewSchedule({ cardKey: first.cardKey, dueAt }),
      [second.cardKey]: reviewSchedule({ cardKey: second.cardKey, dueAt }),
    };
    expect(buildStudyQueue({ cards: [first, second], schedules, asOf, newCardLimit: 20, config }).reviews).toEqual([
      first,
      second,
    ]);
    expect(buildStudyQueue({ cards: [second, first], schedules, asOf, newCardLimit: 20, config }).reviews).toEqual([
      second,
      first,
    ]);
  });

  it("keeps the deck's order for new cards", () => {
    const [first, second, third] = [makeMyCard(), makeMyCard(), makeMyCard()];
    const queue = buildStudyQueue({ cards: [first, second, third], schedules: {}, asOf, newCardLimit: 20, config });
    expect(queue.newCards).toEqual([first, second, third]);
  });

  it("does not change the cards it was given", () => {
    const [first, second] = [makeMyCard(), makeMyCard()];
    const cards = [first, second];
    const schedules = {
      [first.cardKey]: reviewSchedule({ cardKey: first.cardKey, dueAt: localInstant({ day: 9 }) }),
      [second.cardKey]: reviewSchedule({ cardKey: second.cardKey, dueAt: localInstant({ day: 5 }) }),
    };
    buildStudyQueue({ cards, schedules, asOf, newCardLimit: 20, config });
    expect(cards).toEqual([first, second]);
  });
});

describe("pickNextCard", () => {
  const [learning, review, newCard, ahead] = [makeMyCard(), makeMyCard(), makeMyCard(), makeMyCard()];
  const full: StudyQueue = {
    learning: [learning],
    reviews: [review],
    newCards: [newCard],
    learnAhead: [ahead],
    heldBackNewCards: 0,
    heldBackReviews: 0,
  };

  it("takes a learning card before anything else", () => {
    expect(pickNextCard(full)).toEqual({ card: learning, kind: "learning" });
  });

  it("takes a review before a new card", () => {
    expect(pickNextCard({ ...full, learning: [] })).toEqual({ card: review, kind: "review" });
  });

  it("takes a new card before learn-ahead", () => {
    expect(pickNextCard({ ...full, learning: [], reviews: [] })).toEqual({ card: newCard, kind: "new" });
  });

  it("takes a learn-ahead card only when nothing else is available", () => {
    expect(pickNextCard({ ...full, learning: [], reviews: [], newCards: [] })).toEqual({
      card: ahead,
      kind: "learnAhead",
    });
  });

  it("gives null when nothing can be studied", () => {
    expect(
      pickNextCard({ learning: [], reviews: [], newCards: [], learnAhead: [], heldBackNewCards: 4, heldBackReviews: 2 }),
    ).toBeNull();
  });
});
