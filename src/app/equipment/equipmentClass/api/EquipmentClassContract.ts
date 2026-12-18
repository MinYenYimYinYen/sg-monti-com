import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type { EquipmentClassDoc, SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";

export interface EquipmentClassContract extends ApiContract, EquipmentRemoveOps {
  /** Every class. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<EquipmentClassDoc[]>;
  };
  /** Upsert on `classKey`. Only the label can change, and an identical save writes nothing. */
  save: {
    params: SaveEquipmentClassParams;
    result: DataResponse<EquipmentClassDoc>;
  };
}
