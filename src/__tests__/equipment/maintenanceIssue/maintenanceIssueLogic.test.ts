import { describe, expect, it } from "vitest";
import {
  collectReferencedKeys,
  isSameIssueContent,
  isWorkDone,
  issueCloseProblem,
  workFieldProblem,
} from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import type { PartWork } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

const work: PartWork = { partKey: "swivel", workType: "replaced", performedOn: "2026-05-05" };
const stored = { classKey: "truck", issueComment: "leaks", partWork: [work] };

describe("isSameIssueContent", () => {
  it("is true for identical content", () => {
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work }] } })).toBe(true);
  });

  it("is false when a comment, a target or a work line differs", () => {
    expect(isSameIssueContent({ stored, incoming: { ...stored, issueComment: "drips" } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, classKey: undefined, equipmentKey: "t8" } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work, price: 12 }] } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [] } })).toBe(false);
  });

  it("notices a changed part note or work type", () => {
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work, partWorkComment: "ceramic" }] } })).toBe(false);
    expect(isSameIssueContent({ stored, incoming: { ...stored, partWork: [{ ...work, workType: undefined }] } })).toBe(false);
  });
});

describe("issueCloseProblem and isWorkDone", () => {
  it("lets an issue with no lines, or only finished lines, close", () => {
    expect(issueCloseProblem({ partWork: [] })).toBeNull();
    expect(issueCloseProblem({ partWork: [work, { ...work, workType: "fixed" }] })).toBeNull();
  });

  it("holds back an issue that has a part with no work type yet", () => {
    const unfinished: PartWork = { partKey: "regulator", performedOn: "2026-05-05" };
    expect(issueCloseProblem({ partWork: [work, unfinished] })).toMatch(/what was done for every part/);
    expect(isWorkDone(unfinished)).toBe(false);
    expect(isWorkDone(work)).toBe(true);
  });
});

describe("workFieldProblem with no type", () => {
  it("allows a line with nothing but a part, and refuses a vendor or price without a type", () => {
    expect(workFieldProblem({ workType: undefined, hasVendor: false, hasPrice: false })).toBeNull();
    expect(workFieldProblem({ workType: undefined, hasVendor: true, hasPrice: false })).toMatch(/Choose what was done/);
    expect(workFieldProblem({ workType: undefined, hasVendor: false, hasPrice: true })).toMatch(/Choose what was done/);
  });
});

describe("collectReferencedKeys", () => {
  it("collects the equipment and the parts of the lines, each once, and no issue-level part", () => {
    const keys = collectReferencedKeys({
      equipmentKey: "t8",
      partWork: [
        { partKey: "a", equipmentKey: "rig3", performedOn: "2026-05-05" },
        { partKey: "a", performedOn: "2026-05-05" },
        { partKey: "b", equipmentKey: "t8", performedOn: "2026-05-05" },
      ],
    });
    expect(keys.partKeys.sort()).toEqual(["a", "b"]);
    expect(keys.equipmentKeys.sort()).toEqual(["rig3", "t8"]);
  });
});
