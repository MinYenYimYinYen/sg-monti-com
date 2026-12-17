import { useAppDispatch } from "@/lib/hooks/redux";
import { maintenanceRequestActions } from "@/app/equipment/maintenanceRequest/maintenanceRequestSlice";
import type { SaveMaintenanceRequestParams } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

/**
 * Files one request and nothing else. A tech holds `maintenanceRequests.write` but not `read`, so this
 * must not load the list the way `useMaintenanceRequests` does. Resolves true when the request was
 * stored. A failure has already been shown to the user by the thunk.
 */
export function useSubmitMaintenanceRequest() {
  const dispatch = useAppDispatch();

  async function submitMaintenanceRequest(params: SaveMaintenanceRequestParams): Promise<boolean> {
    const result = await dispatch(
      maintenanceRequestActions.saveMaintenanceRequest({
        params,
        config: { force: true, loadingMsg: "Sending request...", successMsg: "Request sent" },
      }),
    );
    return result.meta.requestStatus === "fulfilled";
  }

  return { submitMaintenanceRequest };
}
