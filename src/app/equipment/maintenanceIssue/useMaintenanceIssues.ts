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
   * must be able to run again. Resolves true when the issue was stored; a failure has already been
   * shown to the user by the thunk.
   */
  async function saveMaintenanceIssue(params: SaveMaintenanceIssueParams): Promise<boolean> {
    const result = await dispatch(
      maintenanceIssueActions.saveMaintenanceIssue({
        params,
        config: { force: true, loadingMsg: "Saving issue..." },
      }),
    );
    return result.meta.requestStatus === "fulfilled";
  }

  return { saveMaintenanceIssue };
}
