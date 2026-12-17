import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { EQUIPMENT_CLASS_LIST_STALE_MS } from "@/app/equipment/equipmentClass/equipmentClassConst";
import { equipmentClassActions } from "@/app/equipment/equipmentClass/equipmentClassSlice";
import type { SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";

/**
 * Loads every equipment class and returns the action that saves one. Call it once, from a
 * component inside the `equipmentClasses.read` gate.
 */
export function useEquipmentClasses() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      equipmentClassActions.getAllEquipmentClasses({
        params: {},
        config: { loadingMsg: "Loading equipment classes...", staleTime: EQUIPMENT_CLASS_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one class under the key in `params`. Safe to repeat: a save with unchanged content writes
   * nothing. `force` is because a save is something the user asked for, and a failed one must be
   * able to run again.
   */
  function saveEquipmentClass(params: SaveEquipmentClassParams) {
    dispatch(
      equipmentClassActions.saveEquipmentClass({
        params,
        config: { force: true, loadingMsg: "Saving equipment class..." },
      }),
    );
  }

  return { saveEquipmentClass };
}
