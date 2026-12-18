import { createSelector } from "@reduxjs/toolkit";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { AppState } from "@/store";

const selectManageTab = (state: AppState) => state.inboxWorkspace.manageTab;
const selectManageMode = (state: AppState) => state.inboxWorkspace.manageMode;
const selectExpanded = (state: AppState) => state.inboxWorkspace.expanded;
const selectFilter = (state: AppState) => state.inboxWorkspace.filter;
const selectShowRetired = (state: AppState) => state.inboxWorkspace.showRetired;
const selectLastEquipmentKey = (state: AppState) => state.inboxWorkspace.lastEquipmentKey;
const selectLastClassKey = (state: AppState) => state.inboxWorkspace.lastClassKey;
const selectLastPartKey = (state: AppState) => state.inboxWorkspace.lastPartKey;
const selectSelectedEquipmentKey = (state: AppState) => state.inboxWorkspace.selectedEquipmentKey;
const selectSelectedClassKey = (state: AppState) => state.inboxWorkspace.selectedClassKey;
const selectIssueDrafts = (state: AppState) => state.inboxWorkspace.issueDrafts;
const selectDeletionReview = (state: AppState) => state.inboxWorkspace.deletionReview;
const selectSelectedPartKey = (state: AppState) => state.inboxWorkspace.selectedPartKey;

// The hydrated thing behind each key, or null when nothing is chosen or it is not loaded.
const selectLastEquipment = createSelector(
  [selectLastEquipmentKey, equipmentGraphSelect.equipmentMap],
  (key, map) => map.get(key) ?? null,
);
const selectLastClass = createSelector(
  [selectLastClassKey, equipmentClassSelect.docByKey],
  (key, map) => map.get(key) ?? null,
);
const selectLastPart = createSelector(
  [selectLastPartKey, equipmentGraphSelect.partMap],
  (key, map) => map.get(key) ?? null,
);
const selectSelectedEquipment = createSelector(
  [selectSelectedEquipmentKey, equipmentGraphSelect.equipmentMap],
  (key, map) => map.get(key) ?? null,
);
const selectSelectedClass = createSelector(
  [selectSelectedClassKey, equipmentClassSelect.docByKey],
  (key, map) => map.get(key) ?? null,
);
const selectSelectedPart = createSelector(
  [selectSelectedPartKey, equipmentGraphSelect.partMap],
  (key, map) => map.get(key) ?? null,
);

export const inboxWorkspaceSelect = {
  manageTab: selectManageTab,
  manageMode: selectManageMode,
  expanded: selectExpanded,
  filter: selectFilter,
  showRetired: selectShowRetired,
  lastEquipmentKey: selectLastEquipmentKey,
  lastClassKey: selectLastClassKey,
  lastPartKey: selectLastPartKey,
  lastEquipment: selectLastEquipment,
  lastClass: selectLastClass,
  lastPart: selectLastPart,
  selectedEquipmentKey: selectSelectedEquipmentKey,
  selectedClassKey: selectSelectedClassKey,
  selectedPartKey: selectSelectedPartKey,
  selectedEquipment: selectSelectedEquipment,
  selectedClass: selectSelectedClass,
  selectedPart: selectSelectedPart,
  issueDrafts: selectIssueDrafts,
  deletionReview: selectDeletionReview,
};
