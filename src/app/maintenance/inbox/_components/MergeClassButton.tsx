"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Merge } from "lucide-react";
import { pluralize } from "@/app/equipment/_lib/mergeCheck";
import { getAllEquipment } from "@/app/equipment/equipment/equipmentSlice";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { classMergeCheck, classMergeImpact } from "@/app/equipment/equipmentClass/equipmentClassMergeLogic";
import { mergeEquipmentClass } from "@/app/equipment/equipmentClass/equipmentClassSlice";
import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { getAllMaintenanceIssues } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { getAllParts } from "@/app/equipment/part/partSlice";
import { MergeEntityDialog } from "@/app/maintenance/inbox/_components/MergeEntityDialog";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { useAppDispatch } from "@/lib/hooks/redux";
import { can } from "@/permission/can";
import { Button } from "@/style/components/button";

/**
 * Merges a duplicate class into another: its equipment, parts and class-only issues move to the
 * survivor, which keeps its own name, and the duplicate is removed. Refused while the two share a shop
 * number or a top-level part name; the dialog lists them so Kevin can rename or delete first. Shown
 * only to someone who holds `equipmentClasses.delete`.
 */
export function MergeClassButton({ item }: { item: EquipmentClassDoc }) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const [open, setOpen] = useState(false);

  if (!allows(can.equipmentClasses.delete)) return null;
  return (
    <>
      <Button type="button" size="sm" variant="destructive" intensity="ghost" onClick={() => setOpen(true)}>
        <Merge className="size-4" /> Merge into...
      </Button>
      {open && <MergeClassDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function MergeClassDialog({ item, onClose }: { item: EquipmentClassDoc; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const classes = useSelector(equipmentClassSelect.docs);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const parts = useSelector(equipmentGraphSelect.parts);
  const issues = useSelector(equipmentGraphSelect.issues);

  const options = classes
    .filter((other) => other.classKey !== item.classKey && !other.retired)
    .map((other) => ({ value: other.classKey, label: other.label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  function check(intoKey: string) {
    return classMergeCheck({ fromKey: item.classKey, intoKey, classes, equipment, parts });
  }

  function describeMove(intoKey: string): string {
    const impact = classMergeImpact({ fromKey: item.classKey, equipment, parts, issues });
    const survivor = classes.find((other) => other.classKey === intoKey)?.label ?? "the other class";
    const moved: string[] = [];
    if (impact.equipmentKeys.length > 0) moved.push(pluralize(impact.equipmentKeys.length, "piece of equipment", "pieces of equipment"));
    if (impact.partKeys.length > 0) moved.push(pluralize(impact.partKeys.length, "part", "parts"));
    if (impact.issues > 0) moved.push(pluralize(impact.issues, "class-only issue", "class-only issues"));
    return moved.length > 0 ? `${moved.join(", ")} will move to ${survivor}.` : "Nothing is recorded under it yet.";
  }

  async function merge(intoKey: string): Promise<boolean> {
    const result = await dispatch(
      mergeEquipmentClass({
        params: { fromKey: item.classKey, intoKey },
        config: { force: true, loadingMsg: "Merging..." },
      }),
    );
    // The thunk has already said why when it was rejected.
    if (result.meta.requestStatus !== "fulfilled") return false;
    // Equipment, parts and issues now name the survivor: bring them up to date.
    const reload = { params: {}, config: { force: true, showLoading: false } };
    dispatch(getAllEquipment(reload));
    dispatch(getAllParts(reload));
    dispatch(getAllMaintenanceIssues(reload));
    return true;
  }

  return (
    <MergeEntityDialog
      title={`Merge ${item.label} into another class`}
      description={`Use this for a duplicate class. Its equipment, parts and class-only issues move to the class you pick, which keeps its own name, and ${item.label} is removed. This cannot be undone.`}
      fieldLabel="Keep this class"
      placeholder="Choose the class to keep"
      options={options}
      check={check}
      describeMove={describeMove}
      merge={merge}
      onClose={onClose}
    />
  );
}
