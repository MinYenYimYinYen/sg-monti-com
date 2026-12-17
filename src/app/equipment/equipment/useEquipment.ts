import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { EQUIPMENT_LIST_STALE_MS } from "@/app/equipment/equipment/equipmentConst";
import { equipmentActions } from "@/app/equipment/equipment/equipmentSlice";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";

/**
 * Loads every piece of equipment and returns the action that saves one. Call it once, from a
 * component inside the `equipment.read` gate.
 */
export function useEquipment() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      equipmentActions.getAllEquipment({
        params: {},
        config: { loadingMsg: "Loading equipment...", staleTime: EQUIPMENT_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one piece of equipment under the key in `params`. Safe to repeat: a save with unchanged
   * content writes nothing. A property left out is removed. `force` is because a save is something
   * the user asked for, and a failed one must be able to run again. Resolves true when it was
   * stored; a failure has already been shown to the user by the thunk.
   */
  async function saveEquipment(params: SaveEquipmentParams): Promise<boolean> {
    const result = await dispatch(
      equipmentActions.saveEquipment({ params, config: { force: true, loadingMsg: "Saving equipment..." } }),
    );
    return result.meta.requestStatus === "fulfilled";
  }

  return { saveEquipment };
}
