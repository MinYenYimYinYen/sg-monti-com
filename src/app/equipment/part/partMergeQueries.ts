import { executeEquipmentDeletion } from "@/app/equipment/deletion/equipmentDeletionRegistry";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { partMergeProblem } from "@/app/equipment/part/partMergeLogic";
import type { MergePartParams, PartMergeAssessment, PartMergeResult } from "@/app/equipment/part/PartTypes";
import { AppError } from "@/lib/errors/AppError";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";

// Server only. The caller has already connected to the database.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

type Assessed = PartMergeAssessment & { childPartKeys: string[] };

/** What merging would move, or why it cannot be done. Reads only. */
export async function assessPartMerge({ fromKey, intoKey }: MergePartParams): Promise<Assessed> {
  const parts = await PartModel.find().select("partKey classKey parentPartKey name").lean();
  const problem = partMergeProblem({ fromKey, intoKey, parts });
  const childPartKeys = parts.filter((part) => part.parentPartKey === fromKey).map((part) => part.partKey);
  const issues = await MaintenanceIssueModel.find({ "partWork.partKey": fromKey }).select("partWork.partKey").lean();
  const workLines = issues.reduce(
    (sum, issue) => sum + issue.partWork.filter((line) => line.partKey === fromKey).length,
    0,
  );
  return { problem, issues: issues.length, workLines, childParts: childPartKeys.length, childPartKeys };
}

/**
 * Moves the work lines and sub-parts of `fromKey` onto `intoKey`, then removes `fromKey` through the
 * delete graph. Not a transaction: a failure part-way leaves the part that goes with nothing pointing
 * at it, and running the merge again finishes it. Throws the reason when the merge is not allowed.
 */
export async function mergeParts({ fromKey, intoKey }: MergePartParams): Promise<PartMergeResult> {
  const assessed = await assessPartMerge({ fromKey, intoKey });
  if (assessed.problem) throw validationError(assessed.problem);

  await PartModel.updateMany({ parentPartKey: fromKey }, { $set: { parentPartKey: intoKey } });
  await MaintenanceIssueModel.updateMany(
    { "partWork.partKey": fromKey },
    { $set: { "partWork.$[line].partKey": intoKey } },
    { arrayFilters: [{ "line.partKey": fromKey }] },
  );

  const removal = await executeEquipmentDeletion({ entity: "part", keys: [fromKey] });
  if (!removal.ok) throw validationError(describeBlockers(removal.assessment));

  return {
    fromKey,
    intoKey,
    childPartKeys: assessed.childPartKeys,
    issues: assessed.issues,
    workLines: assessed.workLines,
  };
}
