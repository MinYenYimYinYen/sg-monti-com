import { describe, expect, it } from "vitest";
import { accountWaitMs, isIpBlocked, tryAgainMessage } from "@/app/auth/_lib/loginThrottleLogic";

const last = new Date("2026-12-21T12:00:00Z");
const after = (seconds: number) => new Date(last.getTime() + seconds * 1000);

describe("accountWaitMs", () => {
  it("has no wait with no failures", () => {
    expect(accountWaitMs({ failedCount: 0, lastFailedAt: undefined, now: last })).toBe(0);
    expect(accountWaitMs({ failedCount: 0, lastFailedAt: last, now: last })).toBe(0);
  });

  it.each([
    [1, 1],
    [2, 2],
    [3, 4],
    [4, 8],
    [5, 16],
    [6, 30],
    [9, 30],
  ])("waits %i failures for %i seconds", (failedCount, seconds) => {
    expect(accountWaitMs({ failedCount, lastFailedAt: last, now: last })).toBe(seconds * 1000);
  });

  it("counts the wait down and ends it", () => {
    expect(accountWaitMs({ failedCount: 3, lastFailedAt: last, now: after(1) })).toBe(3000);
    expect(accountWaitMs({ failedCount: 3, lastFailedAt: last, now: after(4) })).toBe(0);
    expect(accountWaitMs({ failedCount: 3, lastFailedAt: last, now: after(60) })).toBe(0);
  });

  it("locks for 15 minutes from 10 failures", () => {
    expect(accountWaitMs({ failedCount: 10, lastFailedAt: last, now: last })).toBe(15 * 60 * 1000);
    expect(accountWaitMs({ failedCount: 25, lastFailedAt: last, now: after(14 * 60) })).toBe(60 * 1000);
    expect(accountWaitMs({ failedCount: 10, lastFailedAt: last, now: after(15 * 60) })).toBe(0);
  });
});

describe("isIpBlocked", () => {
  it("blocks at 30 failures, not before", () => {
    expect(isIpBlocked(29)).toBe(false);
    expect(isIpBlocked(30)).toBe(true);
  });
});

describe("tryAgainMessage", () => {
  it("speaks in seconds, then minutes, rounding up", () => {
    expect(tryAgainMessage(1)).toBe("Try again in 1 second.");
    expect(tryAgainMessage(4200)).toBe("Try again in 5 seconds.");
    expect(tryAgainMessage(61_000)).toBe("Try again in 2 minutes.");
    expect(tryAgainMessage(15 * 60 * 1000)).toBe("Try again in 15 minutes.");
  });
});
