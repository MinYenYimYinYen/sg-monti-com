import { equipmentSelect } from "@/app/equipment/equipment/equipmentSelect";
import { partSelect } from "@/app/equipment/part/partSelect";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import type { AppThunk } from "@/store";

// Equipment and parts know their class, so these look it up in the store at dispatch time. Reading
// the store (not the form's props) matters for a record created a moment ago from the dialog.

/** Record that Kevin chose this equipment for an issue. */
export const pickEquipmentForIssue =
  (equipmentKey: string): AppThunk =>
  (dispatch, getState) => {
    const classKey = equipmentSelect.docByKey(getState()).get(equipmentKey)?.classKey ?? "";
    dispatch(inboxWorkspaceActions.pickedEquipment({ equipmentKey, classKey }));
  };

/** Record that Kevin chose this part for an issue. */
export const pickPartForIssue =
  (partKey: string): AppThunk =>
  (dispatch, getState) => {
    const classKey = partSelect.docByKey(getState()).get(partKey)?.classKey ?? "";
    dispatch(inboxWorkspaceActions.pickedPart({ partKey, classKey }));
  };
