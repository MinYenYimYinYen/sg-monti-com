import { describe, expect, it } from "vitest";
import { statusMoveProblem } from "@/app/equipment/maintenanceRequest/maintenanceRequestLogic";
import { parseSetStatusParams } from "@/app/equipment/maintenanceRequest/maintenanceRequestSchema";

describe("statusMoveProblem", () => {
  it("allows moving forward, and closing straight from submitted", () => {
    expect(statusMoveProblem("submitted", "acknowledged")).toBeNull();
    expect(statusMoveProblem(undefined, "acknowledged")).toBeNull();
    expect(statusMoveProblem("acknowledged", "closed")).toBeNull();
    expect(statusMoveProblem("submitted", "closed")).toBeNull();
  });

  it("allows repeating the current status", () => {
    expect(statusMoveProblem("acknowledged", "acknowledged")).toBeNull();
    expect(statusMoveProblem("closed", "closed")).toBeNull();
  });

  it("refuses leaving closed and going back", () => {
    expect(statusMoveProblem("closed", "acknowledged")).not.toBeNull();
    expect(statusMoveProblem("acknowledged", "submitted")).not.toBeNull();
  });
});

describe("parseSetStatusParams", () => {
  const requestId = "0b1f4a52-7c0e-4d0a-9a53-0a4f9c1b2d3e";

  it("accepts acknowledged and closed", () => {
    expect(parseSetStatusParams({ requestId, status: "acknowledged" }).ok).toBe(true);
    expect(parseSetStatusParams({ requestId, status: "closed" }).ok).toBe(true);
  });

  it("refuses submitted, an unknown status and a bad key", () => {
    expect(parseSetStatusParams({ requestId, status: "submitted" }).ok).toBe(false);
    expect(parseSetStatusParams({ requestId, status: "in process" }).ok).toBe(false);
    expect(parseSetStatusParams({ requestId: "nope", status: "closed" }).ok).toBe(false);
  });
});
