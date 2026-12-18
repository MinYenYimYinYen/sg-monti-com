import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type {
  MaintenanceRequestDoc,
  SaveMaintenanceRequestParams,
  SetRequestStatusParams,
} from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

export interface MaintenanceRequestContract extends ApiContract, EquipmentRemoveOps {
  /** Every request, with or without issues. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<MaintenanceRequestDoc[]>;
  };
  /**
   * Files a request under `requestId`. A new request takes its reporter from the signed-in user, or
   * from `credentials` on a kiosk session. Filing a key that exists changes nothing and returns the
   * stored request.
   */
  save: {
    params: SaveMaintenanceRequestParams;
    result: DataResponse<MaintenanceRequestDoc>;
  };
  /**
   * Moves a request to "acknowledged" or "closed" and stamps the time. Repeating the status it
   * already has changes nothing. Refuses a closed request and any step backward. Closing records who
   * did it, and on a kiosk session needs `credentials` (one act, checked once, never stored).
   */
  setStatus: {
    params: SetRequestStatusParams;
    result: DataResponse<MaintenanceRequestDoc>;
  };
}
