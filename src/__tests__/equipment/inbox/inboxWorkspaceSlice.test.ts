import { describe, expect, it } from "vitest";
import { saveMaintenanceIssue } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { mergePart } from "@/app/equipment/part/partSlice";
import { inboxWorkspaceActions, inboxWorkspaceReducer } from "@/app/maintenance/inbox/inboxWorkspaceSlice";

const start = inboxWorkspaceReducer(undefined, { type: "init" });

describe("inboxWorkspaceSlice", () => {
  it("starts with nothing chosen on the Classes tab", () => {
    expect(start.manageTab).toBe("classes");
    expect(start.manageMode).toBe("details");
    expect(start.lastEquipmentKey).toBe("");
    expect(start.selectedClassKey).toBe("");
  });

  it("keeps the mode when the entity tab changes", () => {
    const state = inboxWorkspaceReducer(start, inboxWorkspaceActions.setManageMode("details"));
    const moved = inboxWorkspaceReducer(state, inboxWorkspaceActions.setManageTab("parts"));
    expect(moved).toMatchObject({ manageTab: "parts", manageMode: "details" });
  });

  it("a pick sets both last and selected, brings the class along, and switches tab", () => {
    const state = inboxWorkspaceReducer(start, inboxWorkspaceActions.pickedEquipment({ equipmentKey: "rig8", classKey: "rig" }));
    expect(state).toMatchObject({
      lastEquipmentKey: "rig8",
      selectedEquipmentKey: "rig8",
      lastClassKey: "rig",
      selectedClassKey: "rig",
      manageTab: "equipment",
    });
    const part = inboxWorkspaceReducer(state, inboxWorkspaceActions.pickedPart({ partKey: "swivel", classKey: "rig" }));
    expect(part).toMatchObject({ lastPartKey: "swivel", selectedPartKey: "swivel", manageTab: "parts", lastEquipmentKey: "rig8" });
    const cls = inboxWorkspaceReducer(part, inboxWorkspaceActions.pickedClass("truck"));
    expect(cls).toMatchObject({ lastClassKey: "truck", selectedClassKey: "truck", manageTab: "classes" });
  });

  it("selecting in the panel moves the selection and leaves the last pick alone", () => {
    const picked = inboxWorkspaceReducer(start, inboxWorkspaceActions.pickedEquipment({ equipmentKey: "rig8", classKey: "rig" }));
    const state = inboxWorkspaceReducer(picked, inboxWorkspaceActions.selectEquipment("truck8"));
    expect(state.selectedEquipmentKey).toBe("truck8");
    expect(state.lastEquipmentKey).toBe("rig8");
  });
});

describe("inboxWorkspaceSlice tree state", () => {
  it("starts closed, unfiltered and hiding retired records", () => {
    expect(start.expanded).toEqual({ equipment: [], parts: [] });
    expect(start.filter).toEqual({ equipment: "", classes: "", parts: "" });
    expect(start.showRetired).toBe(false);
  });

  it("toggles a node open and closed per tab", () => {
    const open = inboxWorkspaceReducer(start, inboxWorkspaceActions.toggleExpanded({ tab: "equipment", key: "t8" }));
    expect(open.expanded).toEqual({ equipment: ["t8"], parts: [] });
    const closed = inboxWorkspaceReducer(open, inboxWorkspaceActions.toggleExpanded({ tab: "equipment", key: "t8" }));
    expect(closed.expanded.equipment).toEqual([]);
  });

  it("opens many nodes without repeating one", () => {
    const first = inboxWorkspaceReducer(start, inboxWorkspaceActions.expandMany({ tab: "parts", keys: ["a", "b"] }));
    const again = inboxWorkspaceReducer(first, inboxWorkspaceActions.expandMany({ tab: "parts", keys: ["b", "c"] }));
    expect([...again.expanded.parts].sort()).toEqual(["a", "b", "c"]);
  });

  it("keeps a filter per tab and the retired switch", () => {
    const typed = inboxWorkspaceReducer(start, inboxWorkspaceActions.setFilter({ tab: "parts", text: "swivel" }));
    expect(typed.filter).toEqual({ equipment: "", classes: "", parts: "swivel" });
    expect(inboxWorkspaceReducer(typed, inboxWorkspaceActions.setShowRetired(true)).showRetired).toBe(true);
  });
});

describe("inboxWorkspaceSlice issue drafts", () => {
  const draft = { issueId: "i1", requestId: "r1", target: null, issueComment: "leaks", partWork: [] };

  it("keeps a draft by issue id and replaces it on the next edit", () => {
    const first = inboxWorkspaceReducer(start, inboxWorkspaceActions.setIssueDraft(draft));
    const second = inboxWorkspaceReducer(first, inboxWorkspaceActions.setIssueDraft({ ...draft, issueComment: "drips" }));
    expect(Object.keys(second.issueDrafts)).toEqual(["i1"]);
    expect(second.issueDrafts.i1.issueComment).toBe("drips");
  });

  it("removes a draft on discard", () => {
    const first = inboxWorkspaceReducer(start, inboxWorkspaceActions.setIssueDraft(draft));
    expect(inboxWorkspaceReducer(first, inboxWorkspaceActions.discardIssueDraft("i1")).issueDrafts).toEqual({});
  });

  it("removes a draft when that issue is saved, and only that one", () => {
    let state = inboxWorkspaceReducer(start, inboxWorkspaceActions.setIssueDraft(draft));
    state = inboxWorkspaceReducer(state, inboxWorkspaceActions.setIssueDraft({ ...draft, issueId: "i2" }));
    const saved = { type: saveMaintenanceIssue.fulfilled.type, payload: { issueId: "i1" } };
    expect(Object.keys(inboxWorkspaceReducer(state, saved).issueDrafts)).toEqual(["i2"]);
  });
});

describe("inboxWorkspaceSlice merged parts", () => {
  const line = (partKey: string) => ({
    lineId: partKey,
    partKey,
    equipmentKey: "",
    workType: "replaced" as const,
    vendor: "",
    price: "",
    performedOn: "2026-12-01",
    partWorkComment: "",
  });
  const merged = { type: mergePart.fulfilled.type, payload: { fromKey: "swivle", intoKey: "swivel" } };

  it("carries the selection, the last pick and unsaved work lines over to the survivor", () => {
    let state = inboxWorkspaceReducer(start, inboxWorkspaceActions.pickedPart({ partKey: "swivle", classKey: "rig" }));
    state = inboxWorkspaceReducer(state, inboxWorkspaceActions.toggleExpanded({ tab: "parts", key: "swivle" }));
    state = inboxWorkspaceReducer(
      state,
      inboxWorkspaceActions.setIssueDraft({
        issueId: "i1",
        requestId: "r1",
        target: null,
        issueComment: "",
        partWork: [line("swivle"), line("tank")],
      }),
    );
    const after = inboxWorkspaceReducer(state, merged);
    expect(after).toMatchObject({ selectedPartKey: "swivel", lastPartKey: "swivel" });
    expect(after.expanded.parts).toEqual([]);
    expect(after.issueDrafts.i1.partWork.map((work) => work.partKey)).toEqual(["swivel", "tank"]);
  });

  it("leaves a selection of some other part alone", () => {
    const state = inboxWorkspaceReducer(start, inboxWorkspaceActions.pickedPart({ partKey: "tank", classKey: "rig" }));
    expect(inboxWorkspaceReducer(state, merged)).toMatchObject({ selectedPartKey: "tank", lastPartKey: "tank" });
  });
});

describe("inboxWorkspaceSlice deletion review", () => {
  const started = { entity: "equipment" as const, key: "t8", label: "Truck 8" };

  it("starts a review with no assessment, and cancels it", () => {
    const state = inboxWorkspaceReducer(start, inboxWorkspaceActions.deletionStarted(started));
    expect(state.deletionReview).toEqual({ ...started, assessment: null });
    expect(inboxWorkspaceReducer(state, inboxWorkspaceActions.deletionCancelled()).deletionReview).toBeNull();
  });

  it("forgets a deleted record, including one removed by a cascade, and its draft and open node", () => {
    let state = inboxWorkspaceReducer(start, inboxWorkspaceActions.pickedEquipment({ equipmentKey: "t8", classKey: "truck" }));
    state = inboxWorkspaceReducer(state, inboxWorkspaceActions.pickedPart({ partKey: "reel", classKey: "truck" }));
    state = inboxWorkspaceReducer(state, inboxWorkspaceActions.toggleExpanded({ tab: "equipment", key: "t8" }));
    state = inboxWorkspaceReducer(state, inboxWorkspaceActions.setIssueDraft({ issueId: "i1", requestId: "r1", target: null, issueComment: "", partWork: [] }));
    const removed = {
      type: "x/remove/fulfilled",
      payload: { removed: [{ entity: "equipment", keys: ["t8"] }, { entity: "maintenanceIssue", keys: ["i1"] }] },
    };
    const after = inboxWorkspaceReducer(state, removed);
    expect(after).toMatchObject({ selectedEquipmentKey: "", lastEquipmentKey: "", selectedPartKey: "reel" });
    expect(after.expanded.equipment).toEqual([]);
    expect(after.issueDrafts).toEqual({});
  });
});
