import { MERGE_OK, mergeRefused, pluralize, sameText, type MergeCheck, type MergeClash } from "@/app/equipment/_lib/mergeCheck";
import { equipmentLabel } from "@/app/equipment/graph/_lib/workTree";

type MergeClass = { classKey: string; label: string };
type MergeEquipment = { equipmentKey: string; classKey: string; equipmentId: number };
type MergePart = { partKey: string; classKey: string; name: string; parentPartKey?: string };

/**
 * Why class `fromKey` cannot be merged into `intoKey`, or null, with the pairs to sort out first. A
 * merge moves the equipment, parts and class-only issues of the first class onto the second and
 * removes the first. Equipment and parts stay with their class, so two of them that would be the same
 * thing in one class (the same shop number, or two top-level parts of one name) block it: Kevin
 * renames or deletes one of each pair first. Retired records count. Shared by the server (which stays
 * the authority) and the dialog.
 */
export function classMergeCheck({
  fromKey,
  intoKey,
  classes,
  equipment,
  parts,
}: {
  fromKey: string;
  intoKey: string;
  classes: MergeClass[];
  equipment: MergeEquipment[];
  parts: MergePart[];
}): MergeCheck {
  if (fromKey === intoKey) return mergeRefused("A class cannot be merged into itself.");
  const from = classes.find((item) => item.classKey === fromKey);
  const into = classes.find((item) => item.classKey === intoKey);
  if (!from || !into) return mergeRefused("That class no longer exists.");

  const staying = equipment.filter((item) => item.classKey === intoKey);
  const equipmentClashes: MergeClash[] = equipment
    .filter((item) => item.classKey === fromKey)
    .flatMap((moving) => {
      const keep = staying.find((other) => other.equipmentId === moving.equipmentId);
      return keep
        ? [
            {
              kind: "equipment" as const,
              moveKey: moving.equipmentKey,
              keepKey: keep.equipmentKey,
              label: `${equipmentLabel({ classLabel: from.label, equipmentId: moving.equipmentId })} and ${equipmentLabel({
                classLabel: into.label,
                equipmentId: keep.equipmentId,
              })}`,
            },
          ]
        : [];
    });

  // Only top-level parts can meet: a sub-part moves with its parent and stays under it.
  const stayingRoots = parts.filter((part) => part.classKey === intoKey && part.parentPartKey === undefined);
  const partClashes: MergeClash[] = parts
    .filter((part) => part.classKey === fromKey && part.parentPartKey === undefined)
    .flatMap((moving) => {
      const keep = stayingRoots.find((other) => sameText(other.name, moving.name));
      return keep ? [{ kind: "part" as const, moveKey: moving.partKey, keepKey: keep.partKey, label: moving.name }] : [];
    });

  const clashes = [...equipmentClashes, ...partClashes];
  if (clashes.length === 0) return MERGE_OK;

  const found = [
    equipmentClashes.length > 0 && pluralize(equipmentClashes.length, "shop number", "shop numbers"),
    partClashes.length > 0 && pluralize(partClashes.length, "top-level part name", "top-level part names"),
  ].filter(Boolean);
  return {
    problem: `${from.label} and ${into.label} share ${found.join(" and ")}. Rename or delete one of each pair first.`,
    clashes,
  };
}

/** What merging class `fromKey` away would move, for the dialog and the result. */
export function classMergeImpact({
  fromKey,
  equipment,
  parts,
  issues,
}: {
  fromKey: string;
  equipment: MergeEquipment[];
  parts: MergePart[];
  issues: { classKey?: string }[];
}): { equipmentKeys: string[]; partKeys: string[]; issues: number } {
  return {
    equipmentKeys: equipment.filter((item) => item.classKey === fromKey).map((item) => item.equipmentKey),
    partKeys: parts.filter((part) => part.classKey === fromKey).map((part) => part.partKey),
    issues: issues.filter((issue) => issue.classKey === fromKey).length,
  };
}
