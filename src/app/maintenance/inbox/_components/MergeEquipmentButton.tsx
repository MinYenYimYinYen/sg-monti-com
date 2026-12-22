"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Merge } from "lucide-react";
import { pluralize } from "@/app/equipment/_lib/mergeCheck";
import { equipmentMergeCheck, equipmentMergeImpact } from "@/app/equipment/equipment/equipmentMergeLogic";
import { mergeEquipment } from "@/app/equipment/equipment/equipmentSlice";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { Equipment } from "@/app/equipment/graph/graphTypes";
import { getAllMaintenanceIssues } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { MergeEntityDialog } from "@/app/maintenance/inbox/_components/MergeEntityDialog";
import { parentCandidates } from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { revealEquipment } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { useAppDispatch } from "@/lib/hooks/redux";
import { can } from "@/permission/can";
import { Button } from "@/style/components/button";

/**
 * Merges a duplicate piece of equipment into another of its class: its issues, work lines and nested
 * equipment move to the survivor, which keeps its own number and details, and the duplicate is removed.
 * Shown only to someone who holds `equipment.delete` (a merge removes a record and rewrites history).
 */
export function MergeEquipmentButton({ item }: { item: Equipment }) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const [open, setOpen] = useState(false);

  if (!allows(can.equipment.delete)) return null;
  return (
    <>
      <Button type="button" size="sm" variant="destructive" intensity="ghost" onClick={() => setOpen(true)}>
        <Merge className="size-4" /> Merge into...
      </Button>
      {open && <MergeEquipmentDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function MergeEquipmentDialog({ item, onClose }: { item: Equipment; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const issues = useSelector(equipmentGraphSelect.issues);
  const classes = useSelector(equipmentClassSelect.docs);

  // Any other active piece of the class that this one does not carry.
  const options = parentCandidates(
    item.equipmentKey,
    equipment
      .filter((other) => other.classKey === item.classKey && !other.retired)
      .map((other) => ({ key: other.equipmentKey, parentKey: other.parentEquipmentKey, other })),
  )
    .filter(({ other }) => other.equipmentKey !== item.equipmentKey)
    .map(({ other }) => ({ value: other.equipmentKey, label: other.x.pathLabel }))
    .sort((a, b) => a.label.localeCompare(b.label));

  function check(intoKey: string) {
    return equipmentMergeCheck({ fromKey: item.equipmentKey, intoKey, equipment, classes });
  }

  function describeMove(intoKey: string): string {
    const impact = equipmentMergeImpact({ fromKey: item.equipmentKey, equipment, issues });
    const survivor = equipment.find((other) => other.equipmentKey === intoKey)?.x.label ?? "the other";
    const moved: string[] = [];
    if (impact.workLines > 0) moved.push(`${pluralize(impact.workLines, "work line", "work lines")}`);
    if (impact.issues > 0) moved.push(pluralize(impact.issues, "issue", "issues"));
    if (impact.childEquipmentKeys.length > 0) moved.push(`${pluralize(impact.childEquipmentKeys.length, "piece", "pieces")} it carries`);
    return moved.length > 0 ? `${moved.join(", ")} will move to ${survivor}.` : "Nothing is recorded on it yet.";
  }

  async function merge(intoKey: string): Promise<boolean> {
    const result = await dispatch(
      mergeEquipment({
        params: { fromKey: item.equipmentKey, intoKey },
        config: { force: true, loadingMsg: "Merging..." },
      }),
    );
    // The thunk has already said why when it was rejected.
    if (result.meta.requestStatus !== "fulfilled") return false;
    // Issues and work lines now name the survivor: bring them up to date, and show where it went.
    dispatch(getAllMaintenanceIssues({ params: {}, config: { force: true, showLoading: false } }));
    dispatch(revealEquipment(intoKey));
    return true;
  }

  return (
    <MergeEntityDialog
      title={`Merge ${item.x.label} into other equipment`}
      description={`Use this for a duplicate record. Its issues, work lines and the equipment it carries move to the one you pick, which keeps its own number and details, and ${item.x.label} is removed. This cannot be undone.`}
      fieldLabel="Keep this equipment"
      placeholder="Choose the equipment to keep"
      options={options}
      check={check}
      describeMove={describeMove}
      merge={merge}
      onClose={onClose}
    />
  );
}
