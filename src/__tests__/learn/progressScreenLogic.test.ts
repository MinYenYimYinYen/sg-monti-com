import { describe, expect, it } from "vitest";
import { describeNeededPerDay, neededPerDay } from "@/app/learn/admin/_lib/progressScreenLogic";

const base = { cardCount: 40, cardsSeen: 26, today: "2026-12-29", goalBufferDays: 2 };

describe("neededPerDay", () => {
  it("spreads the unseen cards over the weekdays left before the buffer", () => {
    // Tue 29 Dec to Wed 6 Jan is 7 weekdays; 14 unseen.
    expect(neededPerDay({ ...base, goalDate: "2027-01-08" })).toBe(2);
  });

  it("rounds up", () => {
    expect(neededPerDay({ ...base, cardsSeen: 25, goalDate: "2027-01-08" })).toBe(3);
  });

  it("is null with no goal date, a past goal date, or nothing unseen", () => {
    expect(neededPerDay({ ...base, goalDate: null })).toBeNull();
    expect(neededPerDay({ ...base, goalDate: "2026-12-28" })).toBeNull();
    expect(neededPerDay({ ...base, cardsSeen: 40, goalDate: "2027-01-08" })).toBeNull();
  });

  it("counts at least one day when the goal is inside the buffer", () => {
    expect(neededPerDay({ ...base, goalDate: "2026-12-30" })).toBe(14);
  });
});

describe("describeNeededPerDay", () => {
  it("is empty for null and a rate otherwise", () => {
    expect(describeNeededPerDay(null)).toBe("");
    expect(describeNeededPerDay(6)).toBe("6 / day");
  });
});
