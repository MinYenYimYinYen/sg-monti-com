import { executeEquipmentDeletion } from "@/app/equipment/deletion/equipmentDeletionRegistry";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { equipmentMergeCheck, equipmentMergeImpact } from "@/app/equipment/equipment/equipmentMergeLogic";
import type { EquipmentMergeResult, MergeEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import { AppError } from "@/lib/errors/AppError";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";

// Server only. The caller has already connected to the database.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * Moves the issues, work lines and nested equipment of `fromKey` onto `intoKey`, then removes `fromKey`
 * through the delete graph. Not a transaction: a failure part-way leaves the piece that goes with
 * nothing pointing at it, and running the merge again finishes it. Throws the reason when the merge is
 * not allowed.
 */
export async function mergeEquipment({ fromKey, intoKey }: MergeEquipmentParams): Promise<EquipmentMergeResult> {
  const [equipment, classes] = await Promise.all([
    EquipmentModel.find().select("equipmentKey classKey equipmentId parentEquipmentKey").lean(),
    EquipmentClassModel.find().select("classKey label").lean(),
  ]);
  const check = equipmentMergeCheck({ fromKey, intoKey, equipment, classes });
  if (check.problem) throw validationError(check.problem);

  const issues = await MaintenanceIssueModel.find({
    $or: [{ equipmentKey: fromKey }, { "partWork.equipmentKey": fromKey }],
  })
    .select("equipmentKey partWork.equipmentKey")
    .lean();
  const impact = equipmentMergeImpact({ fromKey, equipment, issues });

  await EquipmentModel.updateMany({ parentEquipmentKey: fromKey }, { $set: { parentEquipmentKey: intoKey } });
  await MaintenanceIssueModel.updateMany({ equipmentKey: fromKey }, { $set: { equipmentKey: intoKey } });
  await MaintenanceIssueModel.updateMany(
    { "partWork.equipmentKey": fromKey },
    { $set: { "partWork.$[line].equipmentKey": intoKey } },
    { arrayFilters: [{ "line.equipmentKey": fromKey }] },
  );

  const removal = await executeEquipmentDeletion({ entity: "equipment", keys: [fromKey] });
  if (!removal.ok) throw validationError(describeBlockers(removal.assessment));

  return { fromKey, intoKey, ...impact };
}
