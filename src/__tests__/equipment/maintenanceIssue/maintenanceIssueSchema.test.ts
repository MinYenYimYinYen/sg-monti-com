import { describe, expect, it } from "vitest";
import { parseSaveParams, parseSetClosedParams } from "@/app/equipment/maintenanceIssue/maintenanceIssueSchema";

// Real UUIDs: the schema checks the format. The values mean nothing.
const issueId = "11111111-1111-4111-8111-111111111111";
const requestId = "22222222-2222-4222-8222-222222222222";
const equipmentKey = "33333333-3333-4333-8333-333333333333";
const classKey = "44444444-4444-4444-8444-444444444444";
const partKey = "55555555-5555-4555-8555-555555555555";

const base = { issueId, requestId, shopComment: "", partWork: [] };

describe("maintenanceIssueSchema.parseSaveParams: equipment or class", () => {
  it("accepts an issue that names equipment", () => {
    expect(parseSaveParams({ ...base, equipmentKey }).ok).toBe(true);
  });

  it("accepts an issue that names a class and no equipment", () => {
    expect(parseSaveParams({ ...base, classKey }).ok).toBe(true);
  });

  it("refuses an issue that names neither", () => {
    expect(parseSaveParams({ ...base }).ok).toBe(false);
    expect(parseSaveParams({ ...base, partKey }).ok).toBe(false);
  });

  it("refuses an issue that names both, since the equipment's class decides", () => {
    const result = parseSaveParams({ ...base, equipmentKey, classKey });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("not both");
  });

  it("accepts a part beside either one", () => {
    expect(parseSaveParams({ ...base, equipmentKey, partKey }).ok).toBe(true);
    expect(parseSaveParams({ ...base, classKey, partKey }).ok).toBe(true);
  });

  it("accepts a work line that names no equipment", () => {
    const partWork = [{ partKey, workType: "replaced", performedOn: "2026-05-05" }];
    expect(parseSaveParams({ ...base, classKey, partWork }).ok).toBe(true);
  });

  it("drops a closure sent with a save, since only setClosed moves it", () => {
    const result = parseSaveParams({ ...base, equipmentKey, closedOn: "2026-05-05" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.params).not.toHaveProperty("closedOn");
  });
});

describe("maintenanceIssueSchema.parseSetClosedParams", () => {
  it("accepts closing and re-opening, with or without credentials", () => {
    expect(parseSetClosedParams({ issueId, closed: true }).ok).toBe(true);
    const credentials = { userName: "kevin", password: "x" };
    expect(parseSetClosedParams({ issueId, closed: false, credentials }).ok).toBe(true);
  });

  it("refuses a missing flag, a bad key, and empty credentials", () => {
    expect(parseSetClosedParams({ issueId }).ok).toBe(false);
    expect(parseSetClosedParams({ issueId: "nope", closed: true }).ok).toBe(false);
    const credentials = { userName: "", password: "x" };
    expect(parseSetClosedParams({ issueId, closed: true, credentials }).ok).toBe(false);
  });
});
