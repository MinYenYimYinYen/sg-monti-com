import { executeEquipmentDeletion } from "@/app/equipment/deletion/equipmentDeletionRegistry";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { classMergeCheck, classMergeImpact } from "@/app/equipment/equipmentClass/equipmentClassMergeLogic";
import type {
  EquipmentClassMergeResult,
  MergeEquipmentClassParams,
} from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { AppError } from "@/lib/errors/AppError";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";

// Server only. The caller has already connected to the database.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * Moves the equipment, parts and class-only issues of `fromKey` into `intoKey`, then removes `fromKey`
 * through the delete graph. Not a transaction: a failure part-way leaves the class that goes with
 * nothing in it, and running the merge again finishes it. Throws the reason when the merge is not
 * allowed (including the clashes to sort out first).
 */
export async function mergeEquipmentClasses({
  fromKey,
  intoKey,
}: MergeEquipmentClassParams): Promise<EquipmentClassMergeResult> {
  const [classes, equipment, parts] = await Promise.all([
    EquipmentClassModel.find().select("classKey label").lean(),
    EquipmentModel.find().select("equipmentKey classKey equipmentId").lean(),
    PartModel.find().select("partKey classKey parentPartKey name").lean(),
  ]);
  const check = classMergeCheck({ fromKey, intoKey, classes, equipment, parts });
  if (check.problem) throw validationError(check.problem);

  const classIssues = await MaintenanceIssueModel.find({ classKey: fromKey }).select("classKey").lean();
  const impact = classMergeImpact({ fromKey, equipment, parts, issues: classIssues });

  await EquipmentModel.updateMany({ classKey: fromKey }, { $set: { classKey: intoKey } });
  await PartModel.updateMany({ classKey: fromKey }, { $set: { classKey: intoKey } });
  await MaintenanceIssueModel.updateMany({ classKey: fromKey }, { $set: { classKey: intoKey } });

  const removal = await executeEquipmentDeletion({ entity: "equipmentClass", keys: [fromKey] });
  if (!removal.ok) throw validationError(describeBlockers(removal.assessment));

  return { fromKey, intoKey, ...impact };
}
