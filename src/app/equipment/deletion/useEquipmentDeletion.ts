import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentActions } from "@/app/equipment/equipment/equipmentSlice";
import { equipmentClassActions } from "@/app/equipment/equipmentClass/equipmentClassSlice";
import { maintenanceIssueActions } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { maintenanceRequestActions } from "@/app/equipment/maintenanceRequest/maintenanceRequestSlice";
import { partActions } from "@/app/equipment/part/partSlice";
import type { EquipmentDeletionEntity } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";

/**
 * The steps of deleting an equipment record: start (the server works out what it would affect),
 * then confirm or cancel. Actions only; `DeleteEntityDialog` reads `inboxWorkspaceSelect.deletionReview`.
 * The delete is checked again on the server, so a stale warning cannot let one through.
 */
export function useEquipmentDeletion() {
  const dispatch = useAppDispatch();

  // A fresh answer every time: what points at a record can change between two clicks.
  const assessConfig = { force: true, showLoading: false };

  function assess({ entity, key }: { entity: EquipmentDeletionEntity; key: string }) {
    const params = { key };
    switch (entity) {
      case "equipmentClass":
        return dispatch(equipmentClassActions.assessRemoveEquipmentClass({ params, config: assessConfig }));
      case "part":
        return dispatch(partActions.assessRemovePart({ params, config: assessConfig }));
      case "equipment":
        return dispatch(equipmentActions.assessRemoveEquipment({ params, config: assessConfig }));
      case "maintenanceRequest":
        return dispatch(maintenanceRequestActions.assessRemoveMaintenanceRequest({ params, config: assessConfig }));
      case "maintenanceIssue":
        return dispatch(maintenanceIssueActions.assessRemoveMaintenanceIssue({ params, config: assessConfig }));
    }
  }

  function remove({ entity, key }: { entity: EquipmentDeletionEntity; key: string }) {
    const params = { key };
    const config = { force: true, loadingMsg: "Deleting..." };
    switch (entity) {
      case "equipmentClass":
        return dispatch(equipmentClassActions.removeEquipmentClass({ params, config }));
      case "part":
        return dispatch(partActions.removePart({ params, config }));
      case "equipment":
        return dispatch(equipmentActions.removeEquipment({ params, config }));
      case "maintenanceRequest":
        return dispatch(maintenanceRequestActions.removeMaintenanceRequest({ params, config }));
      case "maintenanceIssue":
        return dispatch(maintenanceIssueActions.removeMaintenanceIssue({ params, config }));
    }
  }

  /** `label` is what the dialog calls the record: its name, or the start of the note. */
  function startRemoval({ entity, key, label }: { entity: EquipmentDeletionEntity; key: string; label: string }) {
    dispatch(inboxWorkspaceActions.deletionStarted({ entity, key, label }));
    assess({ entity, key });
  }

  function cancelRemoval() {
    dispatch(inboxWorkspaceActions.deletionCancelled());
  }

  function confirmRemoval({ entity, key }: { entity: EquipmentDeletionEntity; key: string }) {
    remove({ entity, key });
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
