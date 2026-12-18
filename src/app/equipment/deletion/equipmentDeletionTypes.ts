import type { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";

/** The kinds of record the equipment delete graph knows. Client safe. */
export type EquipmentDeletionEntity =
  | "equipmentClass"
  | "part"
  | "equipment"
  | "maintenanceRequest"
  | "maintenanceIssue";

/** The key of the one record to delete or assess: its `classKey`, `partKey`, `equipmentKey`, `requestId` or `issueId`. */
export type RemoveParams = { key: string };

/** The two ops every equipment contract gets for deleting its own record. */
export type EquipmentRemoveOps = {
  /** What deleting the record would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: RemoveParams;
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes the record and what cascades from it, unless something blocks it. It assesses again
   * first, so a warning that has gone stale cannot let a delete through. The result lists the keys
   * removed, for the slices.
   */
  remove: {
    params: RemoveParams;
    result: DataResponse<DeletionResult>;
  };
};
