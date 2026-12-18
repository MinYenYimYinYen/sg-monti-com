import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type ManageTab = "equipment" | "classes" | "parts";
/** What the bottom half of the manage panel does with the selected item. Add New makes a record of the current tab's kind; history will join. */
export type ManageMode = "details" | "add";

/** The tabs that are trees. */
export type TreeTab = "equipment" | "parts";

/** An empty string means nothing. */
type InboxWorkspaceState = {
  manageTab: ManageTab;
  manageMode: ManageMode;
  /** Keys of the open tree nodes per tree tab (parts also holds the class header keys). Arrays, not Sets, so the store stays plain. */
  expanded: Record<TreeTab, string[]>;
  /** The filter text typed over each tab's list. */
  filter: Record<ManageTab, string>;
  /** Retired records are hidden from the lists unless this is on (a selected one always shows). */
  showRetired: boolean;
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
  manageMode: "details",
  expanded: { equipment: [], parts: [] },
  filter: { equipment: "", classes: "", parts: "" },
  showRetired: false,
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
    setManageMode: (state, action: PayloadAction<ManageMode>) => {
      state.manageMode = action.payload;
    },
    toggleExpanded: (state, action: PayloadAction<{ tab: TreeTab; key: string }>) => {
      const { tab, key } = action.payload;
      const open = state.expanded[tab];
      state.expanded[tab] = open.includes(key) ? open.filter((other) => other !== key) : [...open, key];
    },
    expandMany: (state, action: PayloadAction<{ tab: TreeTab; keys: string[] }>) => {
      const { tab, keys } = action.payload;
      const open = new Set(state.expanded[tab]);
      for (const key of keys) open.add(key);
      state.expanded[tab] = [...open];
    },
    setFilter: (state, action: PayloadAction<{ tab: ManageTab; text: string }>) => {
      state.filter[action.payload.tab] = action.payload.text;
    },
    setShowRetired: (state, action: PayloadAction<boolean>) => {
      state.showRetired = action.payload;
    },
  },
});

export const inboxWorkspaceReducer = inboxWorkspaceSlice.reducer;
export const inboxWorkspaceActions = inboxWorkspaceSlice.actions;
