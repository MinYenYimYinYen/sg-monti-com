import { createSlice, isAnyOf, type PayloadAction } from "@reduxjs/toolkit";
import { assessRemoveEquipment, mergeEquipment, removeEquipment } from "@/app/equipment/equipment/equipmentSlice";
import {
  assessRemoveEquipmentClass,
  mergeEquipmentClass,
  removeEquipmentClass,
} from "@/app/equipment/equipmentClass/equipmentClassSlice";
import {
  assessRemoveMaintenanceIssue,
  removeMaintenanceIssue,
  saveMaintenanceIssue,
} from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import {
  assessRemoveMaintenanceRequest,
  removeMaintenanceRequest,
} from "@/app/equipment/maintenanceRequest/maintenanceRequestSlice";
import { assessRemovePart, mergePart, removePart } from "@/app/equipment/part/partSlice";
import type { EquipmentDeletionEntity } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { IssueDraft } from "@/app/maintenance/inbox/_lib/issueDraftLogic";

export type ManageTab = "equipment" | "classes" | "parts";
/** What the bottom half of the manage panel does with the selected item. Add New makes a record of the current tab's kind; Reports opens its history. */
export type ManageMode = "details" | "reports" | "add";

/** The tabs that are trees. */
export type TreeTab = "equipment" | "parts";

/**
 * A delete Kevin has started and not yet confirmed. `assessment` is null while the server is still
 * working out what the delete would do. `label` is what the dialog calls the record.
 */
export type DeletionReview = {
  entity: EquipmentDeletionEntity;
  key: string;
  label: string;
  assessment: DeletionAssessment | null;
};

const assessThunks = [
  assessRemoveEquipmentClass,
  assessRemovePart,
  assessRemoveEquipment,
  assessRemoveMaintenanceRequest,
  assessRemoveMaintenanceIssue,
];
const removeThunks = [
  removeEquipmentClass,
  removePart,
  removeEquipment,
  removeMaintenanceRequest,
  removeMaintenanceIssue,
];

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
  /**
   * Issue forms with unsaved edits, by issue id. An issue with no entry is clean and shows the stored
   * doc, so a clean form always follows the store. An entry is removed on a successful save or a discard.
   */
  issueDrafts: Record<string, IssueDraft>;
  /** The delete awaiting confirmation in the delete dialog, or null. */
  deletionReview: DeletionReview | null;
};

const initialState: InboxWorkspaceState = {
  manageTab: "classes",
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
  issueDrafts: {},
  deletionReview: null,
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
    setIssueDraft: (state, action: PayloadAction<IssueDraft>) => {
      state.issueDrafts[action.payload.issueId] = action.payload;
    },
    discardIssueDraft: (state, action: PayloadAction<string>) => {
      delete state.issueDrafts[action.payload];
    },
    deletionStarted: (state, action: PayloadAction<Omit<DeletionReview, "assessment">>) => {
      state.deletionReview = { ...action.payload, assessment: null };
    },
    deletionCancelled: (state) => {
      state.deletionReview = null;
    },
  },
  extraReducers: (builder) => {
    // The stored doc is now what the draft said, so the form is clean again.
    builder.addCase(saveMaintenanceIssue.fulfilled, (state, action) => {
      delete state.issueDrafts[action.payload.issueId];
    });
    // A merged-away part is gone, but whatever pointed at it (the panel's selection, the last pick, an
    // unsaved work line) now means the survivor, so Kevin's place and his edits carry on.
    builder.addCase(mergePart.fulfilled, (state, action) => {
      const { fromKey, intoKey } = action.payload;
      if (state.lastPartKey === fromKey) state.lastPartKey = intoKey;
      if (state.selectedPartKey === fromKey) state.selectedPartKey = intoKey;
      state.expanded.parts = state.expanded.parts.filter((key) => key !== fromKey);
      for (const draft of Object.values(state.issueDrafts)) {
        for (const line of draft.partWork) {
          if (line.partKey === fromKey) line.partKey = intoKey;
        }
      }
    });
    // Same for merged equipment: the draft's target and work lines now mean the survivor.
    builder.addCase(mergeEquipment.fulfilled, (state, action) => {
      const { fromKey, intoKey } = action.payload;
      if (state.lastEquipmentKey === fromKey) state.lastEquipmentKey = intoKey;
      if (state.selectedEquipmentKey === fromKey) state.selectedEquipmentKey = intoKey;
      state.expanded.equipment = state.expanded.equipment.filter((key) => key !== fromKey);
      for (const draft of Object.values(state.issueDrafts)) {
        if (draft.target?.kind === "equipment" && draft.target.key === fromKey) draft.target.key = intoKey;
        for (const line of draft.partWork) {
          if (line.equipmentKey === fromKey) line.equipmentKey = intoKey;
        }
      }
    });
    // And merged classes: the panel, the last pick and any draft aimed at the class follow the survivor.
    builder.addCase(mergeEquipmentClass.fulfilled, (state, action) => {
      const { fromKey, intoKey } = action.payload;
      if (state.lastClassKey === fromKey) state.lastClassKey = intoKey;
      if (state.selectedClassKey === fromKey) state.selectedClassKey = intoKey;
      state.expanded.parts = state.expanded.parts.filter((key) => key !== fromKey);
      for (const draft of Object.values(state.issueDrafts)) {
        if (draft.target?.kind === "class" && draft.target.key === fromKey) draft.target.key = intoKey;
      }
    });
    builder.addMatcher(isAnyOf(...assessThunks.map((thunk) => thunk.fulfilled)), (state, action) => {
      // Ignored if Kevin has already cancelled, or started on another record.
      if (state.deletionReview?.key !== action.meta.arg.params.key) return;
      state.deletionReview.assessment = action.payload;
    });
    // The thunk has already told Kevin why (a toast) when it was rejected, so there is nothing to confirm.
    builder.addMatcher(
      isAnyOf(...assessThunks.map((thunk) => thunk.rejected), ...removeThunks.map((thunk) => thunk.rejected)),
      (state) => {
        state.deletionReview = null;
      },
    );
    builder.addMatcher(isAnyOf(...removeThunks.map((thunk) => thunk.fulfilled)), (state) => {
      state.deletionReview = null;
    });
    // Whatever a delete removed, a cascade included, must not stay selected, remembered or half-edited.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const gone = (entity: EquipmentDeletionEntity) => removedKeysFor({ result: action.payload, entity });
      const equipment = gone("equipment");
      const classes = gone("equipmentClass");
      const parts = gone("part");
      const issues = gone("maintenanceIssue");
      if (equipment.has(state.lastEquipmentKey)) state.lastEquipmentKey = "";
      if (equipment.has(state.selectedEquipmentKey)) state.selectedEquipmentKey = "";
      if (classes.has(state.lastClassKey)) state.lastClassKey = "";
      if (classes.has(state.selectedClassKey)) state.selectedClassKey = "";
      if (parts.has(state.lastPartKey)) state.lastPartKey = "";
      if (parts.has(state.selectedPartKey)) state.selectedPartKey = "";
      state.expanded.equipment = state.expanded.equipment.filter((key) => !equipment.has(key));
      state.expanded.parts = state.expanded.parts.filter((key) => !parts.has(key) && !classes.has(key));
      for (const issueId of issues) delete state.issueDrafts[issueId];
    });
  },
});

export const inboxWorkspaceReducer = inboxWorkspaceSlice.reducer;
export const inboxWorkspaceActions = inboxWorkspaceSlice.actions;
