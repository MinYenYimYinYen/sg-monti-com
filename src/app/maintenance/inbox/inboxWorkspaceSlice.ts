import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ManageTab = "equipment" | "classes" | "parts";

/** An empty string means nothing. */
type InboxWorkspaceState = {
  manageTab: ManageTab;
  /** The last thing Kevin chose for an issue. The manage panel follows it. */
  lastEquipmentKey: string;
  lastClassKey: string;
  lastPartKey: string;
  /** What the manage panel is showing. Starts as the last pick, then Kevin can move it. */
  selectedEquipmentKey: string;
  selectedClassKey: string;
  selectedPartKey: string;
};

const initialState: InboxWorkspaceState = {
  manageTab: "equipment",
  lastEquipmentKey: "",
  lastClassKey: "",
  lastPartKey: "",
  selectedEquipmentKey: "",
  selectedClassKey: "",
  selectedPartKey: "",
};

/**
 * Screen state for the inbox's manage panel: what Kevin last chose for an issue, and what the panel
 * has selected. A pick sets both, so the panel follows the issue form; selecting inside the panel
 * moves only the selection. Equipment and parts carry their class, so the Classes tab follows too.
 */
const inboxWorkspaceSlice = createSlice({
  name: "inboxWorkspace",
  initialState,
  reducers: {
    pickedEquipment: (state, action: PayloadAction<{ equipmentKey: string; classKey: string }>) => {
      const { equipmentKey, classKey } = action.payload;
      state.lastEquipmentKey = state.selectedEquipmentKey = equipmentKey;
      state.lastClassKey = state.selectedClassKey = classKey;
      state.manageTab = "equipment";
    },
    pickedClass: (state, action: PayloadAction<string>) => {
      state.lastClassKey = state.selectedClassKey = action.payload;
      state.manageTab = "classes";
    },
    pickedPart: (state, action: PayloadAction<{ partKey: string; classKey: string }>) => {
      const { partKey, classKey } = action.payload;
      state.lastPartKey = state.selectedPartKey = partKey;
      state.lastClassKey = state.selectedClassKey = classKey;
      state.manageTab = "parts";
    },
    selectEquipment: (state, action: PayloadAction<string>) => {
      state.selectedEquipmentKey = action.payload;
    },
    selectClass: (state, action: PayloadAction<string>) => {
      state.selectedClassKey = action.payload;
    },
    selectPart: (state, action: PayloadAction<string>) => {
      state.selectedPartKey = action.payload;
    },
    setManageTab: (state, action: PayloadAction<ManageTab>) => {
      state.manageTab = action.payload;
    },
  },
});

export const inboxWorkspaceReducer = inboxWorkspaceSlice.reducer;
export const inboxWorkspaceActions = inboxWorkspaceSlice.actions;
