import { describe, expect, it } from "vitest";
import {
  changeWorkType,
  closeBlockers,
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
  issueComment: "leaks",
  partWork: [work],
};

describe("draftFromIssue and draftToSaveParams", () => {
  it("round-trips a stored issue", () => {
    expect(draftToSaveParams(draftFromIssue(issue))).toEqual(issue);
  });

  it("round-trips a class issue with no part and no work", () => {
    const stored = { issueId: "i2", requestId: "r1", classKey: "toro", issueComment: "", partWork: [] };
    expect(draftToSaveParams(draftFromIssue(stored))).toEqual(stored);
  });

  it("trims the comment and vendor, and leaves out an empty vendor or price", () => {
    const draft = draftFromIssue(issue);
    draft.issueComment = "  leaks  ";
    draft.partWork = [{ ...draft.partWork[0], vendor: "  Acme ", price: " " }];
    const params = draftToSaveParams(draft);
    expect(params.issueComment).toBe("leaks");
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
    expect(isDraftDirty({ ...draftFromIssue(issue), issueComment: " leaks " }, issue)).toBe(false);
  });

  it("is true after any edit", () => {
    const draft = draftFromIssue(issue);
    expect(isDraftDirty({ ...draft, issueComment: "drips" }, issue)).toBe(true);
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

  it("blocks a work line without a part, a valid date or a sound price", () => {
    const draft = draftFromIssue(issue);
    const line = draft.partWork[0];
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, partKey: "" }] })).toMatch(/Work line 1 needs a part/);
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

describe("work types decide the vendor and price", () => {
  const line = draftFromIssue(issue).partWork[0];

  it("changing to a type that takes neither clears both", () => {
    const withVendor = { ...line, vendor: "Acme", price: "12.5" };
    expect(changeWorkType(withVendor, "fixed")).toMatchObject({ workType: "fixed", vendor: "", price: "" });
    expect(changeWorkType(withVendor, "serviced")).toMatchObject({ vendor: "", price: "" });
    expect(changeWorkType(withVendor, "vendorRepair")).toMatchObject({ vendor: "Acme", price: "12.5" });
  });

  it("leaves a stale vendor and price out of the save of a line that does not take them", () => {
    const draft = draftFromIssue(issue);
    draft.partWork = [{ ...line, workType: "fixed", vendor: "Acme", price: "12.5" }];
    expect(draftToSaveParams(draft).partWork[0]).toEqual({
      partKey: "swivel",
      equipmentKey: "t8",
      workType: "fixed",
      performedOn: "2026-05-05",
    });
  });

  it("requires a vendor and a price on a vendor repair", () => {
    const draft = draftFromIssue(issue);
    const repair = { ...line, workType: "vendorRepair" as const, vendor: "", price: "" };
    expect(issueDraftProblem({ ...draft, partWork: [repair] })).toMatch(/Work line 1: Vendor Repair needs a vendor/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...repair, vendor: "Acme" }] })).toMatch(/needs a price/);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...repair, vendor: "Acme", price: "0" }] })).toBeNull();
  });

  it("does not require either on a replacement", () => {
    const draft = draftFromIssue(issue);
    expect(issueDraftProblem({ ...draft, partWork: [{ ...line, vendor: "", price: "" }] })).toBeNull();
  });
});

describe("work lines with no type yet", () => {
  const line = draftFromIssue(issue).partWork[0];
  const unfinished = { ...line, workType: "" as const, vendor: "", price: "" };

  it("saves with the type left out, and is not a problem to save", () => {
    const draft = { ...draftFromIssue(issue), partWork: [unfinished] };
    expect(issueDraftProblem(draft)).toBeNull();
    expect(draftToSaveParams(draft).partWork[0]).toEqual({
      partKey: "swivel",
      equipmentKey: "t8",
      performedOn: "2026-05-05",
    });
  });

  it("round-trips: a stored line with no type reads back as no type", () => {
    const stored = { ...issue, partWork: [{ partKey: "swivel", performedOn: "2026-05-05" }] };
    expect(draftToSaveParams(draftFromIssue(stored))).toEqual(stored);
    expect(isDraftDirty(draftFromIssue(stored), stored)).toBe(false);
  });

  it("clears the type, vendor and price with changeWorkType(\"\")", () => {
    expect(changeWorkType({ ...line, vendor: "Acme", price: "9" }, "")).toMatchObject({ workType: "", vendor: "", price: "" });
  });

  it("keeps a stray vendor or price out of the save", () => {
    const draft = { ...draftFromIssue(issue), partWork: [{ ...unfinished, vendor: "Acme", price: "9" }] };
    expect(draftToSaveParams(draft).partWork[0]).not.toHaveProperty("vendor");
    expect(draftToSaveParams(draft).partWork[0]).not.toHaveProperty("price");
  });
});

describe("part notes", () => {
  const line = draftFromIssue(issue).partWork[0];

  it("are trimmed and saved", () => {
    const draft = { ...draftFromIssue(issue), partWork: [{ ...line, partWorkComment: "  ceramic  " }] };
    expect(draftToSaveParams(draft).partWork[0].partWorkComment).toBe("ceramic");
    expect(isDraftDirty(draft, issue)).toBe(true);
  });

  it("are left out when blank, and round-trip when stored", () => {
    const blank = { ...draftFromIssue(issue), partWork: [{ ...line, partWorkComment: "   " }] };
    expect(draftToSaveParams(blank).partWork[0]).not.toHaveProperty("partWorkComment");
    const stored = { ...issue, partWork: [{ ...work, partWorkComment: "ceramic" }] };
    expect(draftToSaveParams(draftFromIssue(stored))).toEqual(stored);
  });
});

describe("newWorkLine", () => {
  it("fills in the equipment and today, and leaves the part, type and notes empty", () => {
    const draft = {
      ...newIssueDraft({ issueId: "i9", requestId: "r1" }),
      target: { kind: "equipment" as const, key: "t8" },
    };
    expect(newWorkLine({ draft, lineId: "a", today: "2026-12-18" })).toMatchObject({
      partKey: "",
      equipmentKey: "t8",
      workType: "",
      performedOn: "2026-12-18",
      partWorkComment: "",
    });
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

  it("moves only the lines that were on the old equipment", () => {
    const next = retargetDraft(draft, { kind: "equipment", key: "t9" });
    expect(next.partWork.map((line) => line.equipmentKey)).toEqual(["t9", "rig8", ""]);
  });

  it("drops the equipment from the lines when the target becomes a class", () => {
    const next = retargetDraft(draft, { kind: "class", key: "toro" });
    expect(next.target).toEqual({ kind: "class", key: "toro" });
    expect(next.partWork[0].equipmentKey).toBe("");
    expect(next.partWork[1].equipmentKey).toBe("rig8");
  });
});

describe("closeBlockers", () => {
  const partLabel = (key: string) => (key === "swivel" ? "Hose Reel > Swivel" : key);
  const typed = draftFromIssue(issue);
  const untyped = (partKey: string) => ({ ...typed.partWork[0], partKey, workType: "" as const });

  it("is empty for a clean draft where every line has a type", () => {
    expect(closeBlockers({ draft: typed, isDirty: false, partLabel })).toEqual([]);
  });

  it("asks to save or discard first when dirty", () => {
    expect(closeBlockers({ draft: typed, isDirty: true, partLabel })).toEqual(["Save or discard your changes first."]);
  });

  it("names each part that still needs what was done, and a line with no part", () => {
    const draft = { ...typed, partWork: [untyped("swivel"), untyped("gasket"), untyped("")] };
    expect(closeBlockers({ draft, isDirty: true, partLabel })).toEqual([
      "Save or discard your changes first.",
      "Choose what was done for Hose Reel > Swivel.",
      "Choose what was done for gasket.",
      "Work line 3 needs a part.",
    ]);
  });
});
