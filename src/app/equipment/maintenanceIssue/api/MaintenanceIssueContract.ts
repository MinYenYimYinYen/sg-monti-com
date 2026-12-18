import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type {
  MaintenanceIssueDoc,
  SaveMaintenanceIssueParams,
  SetIssueClosedParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

export interface MaintenanceIssueContract extends ApiContract, EquipmentRemoveOps {
  /** Every issue, open and closed. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<MaintenanceIssueDoc[]>;
  };
  /**
   * Upsert on `issueId`. The issue names exactly one of `equipmentKey` or `classKey`. The request
   * must exist, and so must the class, equipment and parts the issue and its work lines name.
   * `requestId` is fixed once the issue exists. An identical save writes nothing. The closure is
   * left as stored, and a closed issue is refused until it is re-opened.
   */
  save: {
    params: SaveMaintenanceIssueParams;
    result: DataResponse<MaintenanceIssueDoc>;
  };
  /**
   * Closes the issue (`closedOn` today, `closedBySaId` the author) or re-opens it, which removes
   * both. Closing a closed issue, or re-opening an open one, changes nothing.
   */
  setClosed: {
    params: SetIssueClosedParams;
    result: DataResponse<MaintenanceIssueDoc>;
  };
}
