import { describe, expect, it } from "vitest";
import { describeCommonsStatus, retryWaitMs } from "@/app/learn/admin/claude/_lib/commonsHttp";
import {
  COMMONS_PREVIEW_WIDTH_PX,
  COMMONS_RETRY_MAX_WAIT_MS,
  COMMONS_STANDARD_THUMBNAIL_WIDTHS_PX,
  COMMONS_THUMBNAIL_WIDTHS_PX,
  COMMONS_USER_AGENT,
} from "@/app/learn/admin/claude/claudeCardsConst";

describe("thumbnail widths", () => {
  it("are all standard Wikimedia sizes, the only ones its image servers do not refuse", () => {
    for (const width of COMMONS_THUMBNAIL_WIDTHS_PX) {
      expect(COMMONS_STANDARD_THUMBNAIL_WIDTHS_PX).toContain(width);
    }
  });

  it("include the panel's preview width", () => {
    expect(COMMONS_STANDARD_THUMBNAIL_WIDTHS_PX).toContain(COMMONS_PREVIEW_WIDTH_PX);
  });

  it("are tried widest first", () => {
    expect([...COMMONS_THUMBNAIL_WIDTHS_PX].sort((a, b) => b - a)).toEqual(COMMONS_THUMBNAIL_WIDTHS_PX);
  });
});

describe("user agent", () => {
  it("names the app and a way to reach it", () => {
    expect(COMMONS_USER_AGENT).toMatch(/^\S+\/\S+ \(https:\/\/\S+;/);
  });
});

describe("retryWaitMs", () => {
  it("waits as long as the server asks, up to the cap", () => {
    expect(retryWaitMs("2")).toBe(2_000);
    expect(retryWaitMs("600")).toBe(COMMONS_RETRY_MAX_WAIT_MS);
  });

  it("waits a second when the server says nothing usable", () => {
    expect(retryWaitMs(null)).toBe(1_000);
    expect(retryWaitMs("soon")).toBe(1_000);
    expect(retryWaitMs("-3")).toBe(1_000);
  });
});

describe("describeCommonsStatus", () => {
  it("tells the manager to wait on a rate limit", () => {
    expect(describeCommonsStatus(429)).toContain("Wait a minute");
    expect(describeCommonsStatus(404)).toBe("Wikimedia Commons returned 404.");
  });
});
