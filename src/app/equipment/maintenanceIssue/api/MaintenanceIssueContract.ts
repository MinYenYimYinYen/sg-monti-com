import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type {
  MaintenanceIssueDoc,
  SaveMaintenanceIssueParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

export interface MaintenanceIssueContract extends ApiContract {
  /** Every issue, open and closed. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<MaintenanceIssueDoc[]>;
  };
  /**
   * Upsert on `issueId`. The issue names exactly one of `equipmentKey` or `classKey`. The request
   * must exist, and so must the class, equipment and parts the issue and its work lines name.
   * `requestId` is fixed once the issue exists. An identical save writes nothing.
   */
  save: {
    params: SaveMaintenanceIssueParams;
    result: DataResponse<MaintenanceIssueDoc>;
  };
}
