import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { PART_LIST_STALE_MS } from "@/app/equipment/part/partConst";
import { partActions } from "@/app/equipment/part/partSlice";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";

/**
 * Loads every part and returns the action that saves one. Call it once, from a component inside
 * the `parts.read` gate.
 */
export function useParts() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      partActions.getAllParts({
        params: {},
        config: { loadingMsg: "Loading parts...", staleTime: PART_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one part under the key in `params`. Safe to repeat: a save with unchanged content writes
   * nothing. A parent is saved before its children. `force` is because a save is something the
   * user asked for, and a failed one must be able to run again.
   * Resolves true when it was stored; a failure has already been shown to the user by the thunk.
   */
  async function savePart(params: SavePartParams): Promise<boolean> {
    const result = await dispatch(
      partActions.savePart({ params, config: { force: true, loadingMsg: "Saving part..." } }),
    );
    return result.meta.requestStatus === "fulfilled";
  }

  return { savePart };
}
