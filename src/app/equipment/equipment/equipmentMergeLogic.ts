import { wouldCreateCycle } from "@/app/equipment/_lib/wouldCreateCycle";
import { MERGE_OK, mergeRefused, pluralize, type MergeCheck } from "@/app/equipment/_lib/mergeCheck";
import { equipmentLabel } from "@/app/equipment/graph/_lib/workTree";

type MergeEquipment = { equipmentKey: string; classKey: string; equipmentId: number; parentEquipmentKey?: string };
type MergeClass = { classKey: string; label: string };
type MergeIssue = { equipmentKey?: string; partWork: { equipmentKey?: string }[] };

/**
 * Why `fromKey` cannot be merged into `intoKey`, or null, with the pairs to sort out first. A merge
 * moves the issues, work lines and nested equipment of the first piece onto the second and removes
 * the first, so the two must share a class, the survivor cannot be carried by the piece that goes,
 * and a moving piece cannot meet one of the same number already carried by the survivor.
 * `equipment` is every piece, retired included. Shared by the server (which stays the authority) and
 * the dialog (which shows the reason before asking).
 */
export function equipmentMergeCheck({
  fromKey,
  intoKey,
  equipment,
  classes,
}: {
  fromKey: string;
  intoKey: string;
  equipment: MergeEquipment[];
  classes: MergeClass[];
}): MergeCheck {
  if (fromKey === intoKey) return mergeRefused("Equipment cannot be merged into itself.");
  const from = equipment.find((item) => item.equipmentKey === fromKey);
  const into = equipment.find((item) => item.equipmentKey === intoKey);
  if (!from || !into) return mergeRefused("That equipment no longer exists.");
  if (from.classKey !== into.classKey) return mergeRefused("Equipment can only be merged within the same class.");

  const parentByKey = new Map(equipment.map((item) => [item.equipmentKey, item.parentEquipmentKey] as const));
  if (wouldCreateCycle({ key: fromKey, parentKey: intoKey, parentByKey })) {
    return mergeRefused("Equipment cannot be merged into something it carries.");
  }

  const label = (item: MergeEquipment) =>
    equipmentLabel({
      classLabel: classes.find((candidate) => candidate.classKey === item.classKey)?.label ?? "",
      equipmentId: item.equipmentId,
    });
  // The piece that goes may itself be carried by the survivor, so it is not one of the pieces to meet.
  const staying = equipment.filter((item) => item.parentEquipmentKey === intoKey && item.equipmentKey !== fromKey);
  const clashes = equipment
    .filter((item) => item.parentEquipmentKey === fromKey)
    .flatMap((moving) => {
      const keep = staying.find((other) => other.classKey === moving.classKey && other.equipmentId === moving.equipmentId);
      return keep ? [{ kind: "equipment" as const, moveKey: moving.equipmentKey, keepKey: keep.equipmentKey, label: label(moving) }] : [];
    });
  if (clashes.length > 0) {
    return {
      problem: `${pluralize(clashes.length, "piece carried by", "pieces carried by")} ${label(from)} ${
        clashes.length === 1 ? "has" : "have"
      } the same number as one carried by ${label(into)}. Rename or delete one of each pair first.`,
      clashes,
    };
  }
  return MERGE_OK;
}

/** What merging `fromKey` away would touch, for the dialog and the result. */
export function equipmentMergeImpact({
  fromKey,
  equipment,
  issues,
}: {
  fromKey: string;
  equipment: MergeEquipment[];
  issues: MergeIssue[];
}): { issues: number; workLines: number; childEquipmentKeys: string[] } {
  let issueCount = 0;
  let workLines = 0;
  for (const issue of issues) {
    const lines = issue.partWork.filter((line) => line.equipmentKey === fromKey).length;
    workLines += lines;
    if (issue.equipmentKey === fromKey || lines > 0) issueCount += 1;
  }
  const childEquipmentKeys = equipment
    .filter((item) => item.parentEquipmentKey === fromKey)
    .map((item) => item.equipmentKey);
  return { issues: issueCount, workLines, childEquipmentKeys };
}
