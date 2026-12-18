import { describe, expect, it } from "vitest";
import { inboxWorkspaceActions, inboxWorkspaceReducer } from "@/app/maintenance/inbox/inboxWorkspaceSlice";

const start = inboxWorkspaceReducer(undefined, { type: "init" });

describe("inboxWorkspaceSlice", () => {
  it("starts with nothing chosen on the Equipment tab", () => {
    expect(start.manageTab).toBe("equipment");
    expect(start.lastEquipmentKey).toBe("");
    expect(start.selectedClassKey).toBe("");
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
