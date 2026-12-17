import { describe, expect, it } from "vitest";
import { parseSaveParams } from "@/app/equipment/equipment/equipmentSchema";

// Real UUIDs: the schema checks the format. The values mean nothing.
const equipmentKey = "11111111-1111-4111-8111-111111111111";
const classKey = "22222222-2222-4222-8222-222222222222";

const base = { equipmentKey, classKey };

describe("equipmentSchema.parseSaveParams: the shop number", () => {
  it("accepts a whole number from 1", () => {
    expect(parseSaveParams({ ...base, equipmentId: 8 }).ok).toBe(true);
    expect(parseSaveParams({ ...base, equipmentId: 1 }).ok).toBe(true);
  });

  it("refuses zero, a fraction, a negative number, and anything that is not a number", () => {
    for (const equipmentId of [0, 1.5, -3, "8", "8A", null, undefined]) {
      expect(parseSaveParams({ ...base, equipmentId }).ok).toBe(false);
    }
  });
});
