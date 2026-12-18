import { describe, expect, it } from "vitest";
import { parseSetStatusParams } from "@/app/equipment/maintenanceRequest/maintenanceRequestSchema";

const requestId = "22222222-2222-4222-8222-222222222222";

describe("maintenanceRequestSchema.parseSetStatusParams", () => {
  it("accepts acknowledging and closing without credentials (a normal session)", () => {
    expect(parseSetStatusParams({ requestId, status: "acknowledged" }).ok).toBe(true);
    expect(parseSetStatusParams({ requestId, status: "closed" }).ok).toBe(true);
  });

  it("keeps the credentials sent for a kiosk close", () => {
    const credentials = { userName: "kevin", password: "x" };
    const result = parseSetStatusParams({ requestId, status: "closed", credentials });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.params.credentials).toEqual(credentials);
  });

  it("refuses empty credentials, a bad key, and a status that cannot be set", () => {
    expect(parseSetStatusParams({ requestId, status: "closed", credentials: { userName: "", password: "x" } }).ok).toBe(false);
    expect(parseSetStatusParams({ requestId: "nope", status: "closed" }).ok).toBe(false);
    expect(parseSetStatusParams({ requestId, status: "submitted" }).ok).toBe(false);
  });
});
