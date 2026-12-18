import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type { PartDoc, SavePartParams } from "@/app/equipment/part/PartTypes";

export interface PartContract extends ApiContract, EquipmentRemoveOps {
  /** Every part of every class. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<PartDoc[]>;
  };
  /**
   * Upsert on `partKey`. The class cannot change once saved. A new part needs its class to exist.
   * A parent must exist, share the part's class, and not be the part or one of its descendants.
   * An identical save writes nothing.
   */
  save: {
    params: SavePartParams;
    result: DataResponse<PartDoc>;
  };
}
