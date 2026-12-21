import { ApiContract } from "@/lib/api/types/ApiContract";
import type { EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import { DataResponse } from "@/lib/api/types/responses";
import type {
  MergePartParams,
  PartDoc,
  PartMergeAssessment,
  PartMergeResult,
  SavePartParams,
} from "@/app/equipment/part/PartTypes";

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
  /** What merging `fromKey` into `intoKey` would move, or why it cannot be done. Reads only. */
  assessMerge: {
    params: MergePartParams;
    result: DataResponse<PartMergeAssessment>;
  };
  /**
   * Moves every work line and sub-part of `fromKey` onto `intoKey` and removes `fromKey`. The survivor
   * keeps its own name. Assesses again first, so a stale preview cannot let a bad merge through. Gated
   * on `parts.delete`: it removes a record and rewrites history. Not undoable.
   */
  merge: {
    params: MergePartParams;
    result: DataResponse<PartMergeResult>;
  };
}
