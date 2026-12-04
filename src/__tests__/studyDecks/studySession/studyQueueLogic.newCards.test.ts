import { describe, expect, it } from "vitest";
import { makeCardSchedule } from "@/_builders/makeCardSchedule";
import { makeMyCard } from "@/_builders/makeMyCard";
import { buildStudyQueue } from "@/app/studyDecks/studySession/studyQueueLogic";
import { localInstant } from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

// "Now" is June 10 at 15:00. A card first seen "today" was first answered on June 10.
const asOf = localInstant({ day: 10, hour: 15 });
const config = { learnAheadMinutes: 20 };

describe("buildStudyQueue: today's new-card allowance", () => {
  it("offers only as many new cards as the limit", () => {
    const cards = [makeMyCard(), makeMyCard(), makeMyCard(), makeMyCard()];
    const queue = buildStudyQueue({ cards, schedules: {}, asOf, newCardLimit: 3, config });
    expect(queue.newCards).toEqual(cards.slice(0, 3));
    expect(queue.heldBackNewCards).toBe(1);
  });

  it("holds nothing back when the limit covers every new card", () => {
    const cards = [makeMyCard(), makeMyCard()];
    const queue = buildStudyQueue({ cards, schedules: {}, asOf, newCardLimit: 5, config });
    expect(queue.newCards).toEqual(cards);
    expect(queue.heldBackNewCards).toBe(0);
  });

  it("subtracts the cards first seen today from the allowance", () => {
    const seenToday = makeMyCard();
    const unseen = [makeMyCard(), makeMyCard(), makeMyCard()];
    const schedules = {
      [seenToday.cardKey]: makeCardSchedule({
        cardKey: seenToday.cardKey,
        phase: "learning",
        firstReviewedAt: localInstant({ day: 10, hour: 8 }),
        dueAt: localInstant({ day: 10, hour: 23 }),
      }),
    };
    const queue = buildStudyQueue({ cards: [seenToday, ...unseen], schedules, asOf, newCardLimit: 3, config });
    expect(queue.newCards).toEqual(unseen.slice(0, 2));
    expect(queue.heldBackNewCards).toBe(1);
  });

  it("counts a card first seen today whatever phase it has reached since", () => {
    const graduatedToday = makeMyCard();
    const unseen = makeMyCard();
    const schedules = {
      [graduatedToday.cardKey]: makeCardSchedule({
        cardKey: graduatedToday.cardKey,
        phase: "review",
        firstReviewedAt: localInstant({ day: 10, hour: 8 }),
        dueAt: localInstant({ day: 11 }),
      }),
    };
    const queue = buildStudyQueue({ cards: [graduatedToday, unseen], schedules, asOf, newCardLimit: 1, config });
    expect(queue.newCards).toEqual([]);
    expect(queue.heldBackNewCards).toBe(1);
  });

  it("does not count a card first seen on an earlier day", () => {
    const seenYesterday = makeMyCard();
    const unseen = makeMyCard();
    const schedules = {
      [seenYesterday.cardKey]: makeCardSchedule({
        cardKey: seenYesterday.cardKey,
        phase: "review",
        firstReviewedAt: localInstant({ day: 9, hour: 23, minute: 59 }),
        dueAt: localInstant({ day: 20 }),
      }),
    };
    const queue = buildStudyQueue({ cards: [seenYesterday, unseen], schedules, asOf, newCardLimit: 1, config });
    expect(queue.newCards).toEqual([unseen]);
  });

  it("starts the day over at local midnight", () => {
    const seenAt = localInstant({ day: 10, hour: 23, minute: 59 });
    const card = makeMyCard();
    const unseen = makeMyCard();
    const schedules = {
      [card.cardKey]: makeCardSchedule({
        cardKey: card.cardKey,
        phase: "review",
        firstReviewedAt: seenAt,
        dueAt: localInstant({ day: 20 }),
      }),
    };
    const sameDay = buildStudyQueue({ cards: [card, unseen], schedules, asOf: seenAt, newCardLimit: 1, config });
    const nextDay = buildStudyQueue({
      cards: [card, unseen],
      schedules,
      asOf: localInstant({ day: 11, hour: 0, minute: 1 }),
      newCardLimit: 1,
      config,
    });
    expect(sameDay.newCards).toEqual([]);
    expect(nextDay.newCards).toEqual([unseen]);
  });

  it("offers no new cards once the allowance is spent, and never a negative number of them", () => {
    const seen = [makeMyCard(), makeMyCard(), makeMyCard()];
    const unseen = makeMyCard();
    const schedules = Object.fromEntries(
      seen.map((card) => [
        card.cardKey,
        makeCardSchedule({
          cardKey: card.cardKey,
          phase: "review",
          firstReviewedAt: localInstant({ day: 10, hour: 8 }),
          dueAt: localInstant({ day: 20 }),
        }),
      ]),
    );
    const queue = buildStudyQueue({ cards: [...seen, unseen], schedules, asOf, newCardLimit: 2, config });
    expect(queue.newCards).toEqual([]);
    expect(queue.heldBackNewCards).toBe(1);
  });

  it("never cuts a due learning or review card by the new-card limit", () => {
    const learning = makeMyCard();
    const review = makeMyCard();
    const schedules = {
      [learning.cardKey]: makeCardSchedule({
        cardKey: learning.cardKey,
        phase: "learning",
        firstReviewedAt: localInstant({ day: 10, hour: 8 }),
        dueAt: localInstant({ day: 10, hour: 14 }),
      }),
      [review.cardKey]: makeCardSchedule({ cardKey: review.cardKey, phase: "review", dueAt: localInstant({ day: 9 }) }),
    };
    const queue = buildStudyQueue({ cards: [learning, review], schedules, asOf, newCardLimit: 0, config });
    expect(queue.learning).toEqual([learning]);
    expect(queue.reviews).toEqual([review]);
  });
});
