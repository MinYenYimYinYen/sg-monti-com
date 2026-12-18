import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { MAINTENANCE_REQUEST_LIST_STALE_MS } from "@/app/equipment/maintenanceRequest/maintenanceRequestConst";
import { maintenanceRequestActions } from "@/app/equipment/maintenanceRequest/maintenanceRequestSlice";
import type {
  SaveMaintenanceRequestParams,
  SetRequestStatusParams,
} from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

/**
 * Loads every request and returns the action that saves one. Call it once, from a component inside
 * the `maintenanceRequests.read` gate.
 */
export function useMaintenanceRequests() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      maintenanceRequestActions.getAllMaintenanceRequests({
        params: {},
        config: { loadingMsg: "Loading requests...", staleTime: MAINTENANCE_REQUEST_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one request under the key in `params`. Safe to repeat: a save with unchanged content
   * writes nothing. `force` is because a save is something the user asked for, and a failed one
   * must be able to run again.
   */
  function saveMaintenanceRequest(params: SaveMaintenanceRequestParams) {
    dispatch(
      maintenanceRequestActions.saveMaintenanceRequest({
        params,
        config: { force: true, loadingMsg: "Saving request..." },
      }),
    );
  }

  /** Acknowledges or closes a request. Only the status moves; the note never changes. */
  function setRequestStatus(params: SetRequestStatusParams) {
    dispatch(
      maintenanceRequestActions.setMaintenanceRequestStatus({
        params,
        config: { force: true, loadingMsg: "Updating request..." },
      }),
    );
  }

  return { saveMaintenanceRequest, setRequestStatus };
}
