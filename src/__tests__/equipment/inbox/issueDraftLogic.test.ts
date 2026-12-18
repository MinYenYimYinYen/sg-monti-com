import { describe, expect, it } from "vitest";
import {
  draftFromIssue,
  draftToSaveParams,
  isDraftDirty,
  issueDraftProblem,
  newIssueDraft,
  newWorkLine,
  retargetDraft,
} from "@/app/maintenance/inbox/_lib/issueDraftLogic";
import type { PartWork } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

const work: PartWork = {
  partKey: "swivel",
  equipmentKey: "t8",
  workType: "replaced",
  price: 12.5,
  performedOn: "2026-05-05",
};
const issue = {
  issueId: "i1",
  requestId: "r1",
  equipmentKey: "t8",
  partKey: "reel",
  shopComment: "leaks",
  partWork: [work],
};

describe("draftFromIssue and draftToSaveParams", () => {
  it("round-trips a stored issue", () => {
    expect(draftToSaveParams(draftFromIssue(issue))).toEqual(issue);
  });

  it("round-trips a class issue with no part and no work", () => {
    const stored = { issueId: "i2", requestId: "r1", classKey: "toro", shopComment: "", partWork: [] };
    expect(draftToSaveParams(draftFromIssue(stored))).toEqual(stored);
  });

  it("trims the comment and vendor, and leaves out an empty vendor or price", () => {
    const draft = draftFromIssue(issue);
    draft.shopComment = "  leaks  ";
    draft.partWork = [{ ...draft.partWork[0], vendor: "  Acme ", price: " " }];
    const params = draftToSaveParams(draft);
    expect(params.shopComment).toBe("leaks");
    expect(params.partWork[0]).toEqual({
      partKey: "swivel",
      equipmentKey: "t8",
      workType: "replaced",
      vendor: "Acme",
      performedOn: "2026-05-05",
    });
  });
});

describe("isDraftDirty", () => {
  it("is false for a draft made from the stored issue", () => {
    expect(isDraftDirty(draftFromIssue(issue), issue)).toBe(false);
  });

  it("is false when only whitespace around the comment changed", () => {
    expect(isDraftDirty({ ...draftFromIssue(issue), shopComment: " leaks " }, issue)).toBe(false);
  });

  it("is true after any edit", () => {
    const draft = draftFromIssue(issue);
    expect(isDraftDirty({ ...draft, shopComment: "drips" }, issue)).toBe(true);
    expect(isDraftDirty({ ...draft, partKey: "" }, issue)).toBe(true);
    expect(isDraftDirty({ ...draft, partWork: [] }, issue)).toBe(true);
    expect(isDraftDirty({ ...draft, partWork: [{ ...draft.partWork[0], price: "13" }] }, issue)).toBe(true);
    expect(isDraftDirty({ ...draft, target: { kind: "class", key: "truck" } }, issue)).toBe(true);
  });

  it("is true for an issue that is not stored yet", () => {
    expect(isDraftDirty(newIssueDraft({ issueId: "i9", requestId: "r1" }), undefined)).toBe(true);
  });
});

describe("issueDraftProblem", () => {
  it("asks for a target first", () => {
    expect(issueDraftProblem(newIssueDraft({ issueId: "i9", requestId: "r1" }))).toMatch(/equipment or class/);
  });

  it("accepts a stored issue", () => {
    expect(issueDraftProblem(draftFromIssue(issue))).toBeNull();
  });

  it("blocks a work line without a part, a work type, a valid date or a sound price", () => {
    const draft = draftFromIssue(issue);
    const line = draft.partWork[0];
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, partKey: "" }] })).toMatch(/Work line 1 needs a part/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, workType: "" }] })).toMatch(/fixed or replaced/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, performedOn: "" }] })).toMatch(/needs a date/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, performedOn: "2026-02-31" }] })).toMatch(/needs a date/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, price: "abc" }] })).toMatch(/price/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, price: "-1" }] })).toMatch(/price/);
    expect(issueDraftProblem({ ...draft, partWork: [line, { ...line, partKey: "" }] })).toMatch(/Work line 2/);
  });

  it("allows a price of 0 and an empty price", () => {
    const draft = draftFromIssue(issue);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...draft.partWork[0], price: "0" }] })).toBeNull();
    expect(issueDraftProblem({ ...draft, partWork: [{ ...draft.partWork[0], price: "" }] })).toBeNull();
  });
});

describe("newWorkLine", () => {
  it("fills in the equipment, today, and the issue's part on the first line only", () => {
    const draft = {
      ...newIssueDraft({ issueId: "i9", requestId: "r1" }),
      target: { kind: "equipment" as const, key: "t8" },
      partKey: "reel",
    };
    const first = newWorkLine({ draft, lineId: "a", today: "2026-12-18" });
    expect(first).toMatchObject({ partKey: "reel", equipmentKey: "t8", workType: "", performedOn: "2026-12-18" });
    const second = newWorkLine({ draft: { ...draft, partWork: [first] }, lineId: "b", today: "2026-12-18" });
    expect(second.partKey).toBe("");
  });

  it("names no equipment when the issue is about a class", () => {
    const draft = {
      ...newIssueDraft({ issueId: "i9", requestId: "r1" }),
      target: { kind: "class" as const, key: "toro" },
    };
    expect(newWorkLine({ draft, lineId: "a" }).equipmentKey).toBe("");
  });
});

describe("retargetDraft", () => {
  const draft = draftFromIssue({
    ...issue,
    partWork: [work, { ...work, equipmentKey: "rig8" }, { partKey: "swivel", workType: "fixed", performedOn: "2026-05-05" }],
  });

  it("clears the part and moves only the lines that were on the old equipment", () => {
    const next = retargetDraft(draft, { kind: "equipment", key: "t9" });
    expect(next.partKey).toBe("");
    expect(next.partWork.map((line) => line.equipmentKey)).toEqual(["t9", "rig8", ""]);
  });

  it("drops the equipment from the lines when the target becomes a class", () => {
    const next = retargetDraft(draft, { kind: "class", key: "toro" });
    expect(next.target).toEqual({ kind: "class", key: "toro" });
    expect(next.partWork[0].equipmentKey).toBe("");
    expect(next.partWork[1].equipmentKey).toBe("rig8");
  });
});
