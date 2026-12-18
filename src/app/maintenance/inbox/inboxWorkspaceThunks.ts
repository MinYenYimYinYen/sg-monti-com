import { equipmentSelect } from "@/app/equipment/equipment/equipmentSelect";
import { partSelect } from "@/app/equipment/part/partSelect";
import { ancestorKeys, classHeaderKey } from "@/app/maintenance/inbox/_lib/treeLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import type { AppThunk } from "@/store";

// Equipment and parts know their class, so these look it up in the store at dispatch time. Reading
// the store (not the form's props) matters for a record created a moment ago from the dialog.

/** Opens the tree down to this equipment, so its row can be seen. */
export const revealEquipment =
  (equipmentKey: string): AppThunk =>
  (dispatch, getState) => {
    const docs = equipmentSelect.docs(getState());
    const parentByKey = new Map(docs.map((doc) => [doc.equipmentKey, doc.parentEquipmentKey] as const));
    dispatch(inboxWorkspaceActions.expandMany({ tab: "equipment", keys: ancestorKeys(equipmentKey, parentByKey) }));
  };

/** Opens the tree down to this part, including its class header. */
export const revealPart =
  (partKey: string): AppThunk =>
  (dispatch, getState) => {
    const docs = partSelect.docs(getState());
    const parentByKey = new Map(docs.map((doc) => [doc.partKey, doc.parentPartKey] as const));
    const classKey = docs.find((doc) => doc.partKey === partKey)?.classKey;
    const keys = ancestorKeys(partKey, parentByKey);
    if (classKey) keys.push(classHeaderKey(classKey));
    dispatch(inboxWorkspaceActions.expandMany({ tab: "parts", keys }));
  };

/** Record that Kevin chose this equipment for an issue. */
export const pickEquipmentForIssue =
  (equipmentKey: string): AppThunk =>
  (dispatch, getState) => {
    const classKey = equipmentSelect.docByKey(getState()).get(equipmentKey)?.classKey ?? "";
    dispatch(inboxWorkspaceActions.pickedEquipment({ equipmentKey, classKey }));
    dispatch(revealEquipment(equipmentKey));
  };

/** Record that Kevin chose this part for an issue. */
export const pickPartForIssue =
  (partKey: string): AppThunk =>
  (dispatch, getState) => {
    const classKey = partSelect.docByKey(getState()).get(partKey)?.classKey ?? "";
    dispatch(inboxWorkspaceActions.pickedPart({ partKey, classKey }));
    dispatch(revealPart(partKey));
  };
