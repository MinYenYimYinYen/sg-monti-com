import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { MAINTENANCE_ISSUE_LIST_STALE_MS } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import { maintenanceIssueActions } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import type { SaveMaintenanceIssueParams } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

/**
 * Loads every issue and returns the action that saves one. Call it once, from a component inside
 * the `maintenanceIssues.read` gate.
 */
export function useMaintenanceIssues() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      maintenanceIssueActions.getAllMaintenanceIssues({
        params: {},
        config: { loadingMsg: "Loading issues...", staleTime: MAINTENANCE_ISSUE_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one issue under the key in `params`. Safe to repeat: a save with unchanged content
   * writes nothing. `force` is because a save is something the user asked for, and a failed one
   * must be able to run again.
   */
  function saveMaintenanceIssue(params: SaveMaintenanceIssueParams) {
    dispatch(
      maintenanceIssueActions.saveMaintenanceIssue({
        params,
        config: { force: true, loadingMsg: "Saving issue..." },
      }),
    );
  }

  return { saveMaintenanceIssue };
}
