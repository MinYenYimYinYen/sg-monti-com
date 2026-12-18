import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type { EquipmentDoc, SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";

export interface EquipmentContract extends ApiContract, EquipmentRemoveOps {
  /** Every piece of equipment, retired ones included. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<EquipmentDoc[]>;
  };
  /**
   * Upsert on `equipmentKey`. The class cannot change once saved. A new piece needs its class to
   * exist. A parent must exist and not be the equipment or one of its descendants (it may be of any
   * class: a Toro rides on a Truck). An identical save writes nothing.
   */
  save: {
    params: SaveEquipmentParams;
    result: DataResponse<EquipmentDoc>;
  };
}
