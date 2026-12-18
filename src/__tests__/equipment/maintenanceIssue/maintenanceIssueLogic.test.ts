import { describe, expect, it } from "vitest";
import { isSameIssueContent } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import type { PartWork } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

const work: PartWork = { partKey: "swivel", workType: "replaced", performedOn: "2026-05-05" };
const stored = { classKey: "truck", shopComment: "leaks", partWork: [work] };

describe("isSameIssueContent", () => {
  it("is true for identical content", () => {
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work }] } })).toBe(true);
  });

  it("is false when a comment, a target or a work line differs", () => {
    expect(isSameIssueContent({ stored, incoming: { ...stored, shopComment: "drips" } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, classKey: undefined, equipmentKey: "t8" } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work, price: 12 }] } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [] } })).toBe(false);
  });
});
