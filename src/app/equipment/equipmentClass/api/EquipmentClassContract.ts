import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type {
  EquipmentClassDoc,
  EquipmentClassMergeResult,
  MergeEquipmentClassParams,
  SaveEquipmentClassParams,
} from "@/app/equipment/equipmentClass/EquipmentClassTypes";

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
  /**
   * Moves every piece of equipment, part and class-only issue of `fromKey` into `intoKey` and removes
   * `fromKey`. The survivor keeps its own label. Refused while the two share a shop number or a
   * top-level part name (`classMergeCheck`), which Kevin renames or deletes first. Gated on
   * `equipmentClasses.delete`: it removes a record and rewrites history. Not undoable.
   */
  merge: {
    params: MergeEquipmentClassParams;
    result: DataResponse<EquipmentClassMergeResult>;
  };
}
