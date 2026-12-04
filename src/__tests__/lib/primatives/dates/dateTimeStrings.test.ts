import { describe, expect, it } from "vitest";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// Built from local parts so the expectations hold in any time zone.
const nineAm = new Date(2026, 5, 10, 9, 0).toISOString();

describe("dateTimeStrings.addMinutes", () => {
  it("adds minutes to an instant", () => {
    expect(dateTimeStrings.addMinutes({ instant: nineAm, minutes: 10 })).toBe(
      new Date(2026, 5, 10, 9, 10).toISOString(),
    );
  });

  it("subtracts when the minutes are negative", () => {
    expect(dateTimeStrings.addMinutes({ instant: nineAm, minutes: -30 })).toBe(
      new Date(2026, 5, 10, 8, 30).toISOString(),
    );
  });
});

describe("dateTimeStrings.addDays", () => {
  it("adds 24-hour days", () => {
    expect(dateTimeStrings.addDays({ instant: nineAm, days: 3 })).toBe(new Date(2026, 5, 13, 9, 0).toISOString());
  });

  it("adds whole 24-hour blocks, so the gap is exactly the days asked for", () => {
    const later = dateTimeStrings.addDays({ instant: nineAm, days: 200 });
    expect(dateTimeStrings.minutesBetween({ from: nineAm, to: later })).toBe(200 * 24 * 60);
  });
});

describe("dateTimeStrings.isAtOrBefore", () => {
  const later = dateTimeStrings.addMinutes({ instant: nineAm, minutes: 1 });

  it("is true for an earlier instant", () => {
    expect(dateTimeStrings.isAtOrBefore({ instant: nineAm, limit: later })).toBe(true);
  });

  it("is true for the same instant", () => {
    expect(dateTimeStrings.isAtOrBefore({ instant: nineAm, limit: nineAm })).toBe(true);
  });

  it("is false for a later instant", () => {
    expect(dateTimeStrings.isAtOrBefore({ instant: later, limit: nineAm })).toBe(false);
  });
});

describe("dateTimeStrings.earlierOf and laterOf", () => {
  const later = dateTimeStrings.addMinutes({ instant: nineAm, minutes: 5 });

  it("picks the earlier instant whichever order they are given in", () => {
    expect(dateTimeStrings.earlierOf({ first: nineAm, second: later })).toBe(nineAm);
    expect(dateTimeStrings.earlierOf({ first: later, second: nineAm })).toBe(nineAm);
  });

  it("picks the later instant whichever order they are given in", () => {
    expect(dateTimeStrings.laterOf({ first: nineAm, second: later })).toBe(later);
    expect(dateTimeStrings.laterOf({ first: later, second: nineAm })).toBe(later);
  });
});

describe("dateTimeStrings.minutesBetween", () => {
  it("counts minutes forward", () => {
    const later = dateTimeStrings.addMinutes({ instant: nineAm, minutes: 90 });
    expect(dateTimeStrings.minutesBetween({ from: nineAm, to: later })).toBe(90);
  });

  it("is negative when `to` is earlier", () => {
    const earlier = dateTimeStrings.addMinutes({ instant: nineAm, minutes: -15 });
    expect(dateTimeStrings.minutesBetween({ from: nineAm, to: earlier })).toBe(-15);
  });

  it("keeps a fraction of a minute", () => {
    const later = new Date(new Date(nineAm).getTime() + 30 * 1000).toISOString();
    expect(dateTimeStrings.minutesBetween({ from: nineAm, to: later })).toBe(0.5);
  });
});

describe("dateTimeStrings.dayOf", () => {
  it("gives the local calendar day", () => {
    expect(dateTimeStrings.dayOf(new Date(2026, 5, 10, 23, 59).toISOString())).toBe("2026-06-10");
    expect(dateTimeStrings.dayOf(new Date(2026, 5, 11, 0, 1).toISOString())).toBe("2026-06-11");
  });
});

describe("dateTimeStrings.startOfDay", () => {
  it("gives the instant a local day begins", () => {
    expect(dateTimeStrings.startOfDay("2026-06-10")).toBe(new Date(2026, 5, 10, 0, 0).toISOString());
  });

  it("round-trips with dayOf", () => {
    expect(dateTimeStrings.dayOf(dateTimeStrings.startOfDay("2026-06-10"))).toBe("2026-06-10");
  });
});
