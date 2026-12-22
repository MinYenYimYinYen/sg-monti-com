"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import type { EquipmentClassDoc, SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import { DetailField, DetailProblem, RetiredField } from "@/app/maintenance/inbox/_components/DetailField";
import { classEditProblem } from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { DeleteButton } from "@/app/maintenance/inbox/_components/DeleteButton";
import { MergeClassButton } from "@/app/maintenance/inbox/_components/MergeClassButton";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";

type ClassDetailProps = {
  item: EquipmentClassDoc;
  save: (params: SaveEquipmentClassParams) => Promise<boolean>;
};

/** Edits a class: its name and retired. Render with `key` set to the class key. */
export function ClassDetail({ item, save }: ClassDetailProps) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const classes = useSelector(equipmentClassSelect.docs);

  const [label, setLabel] = useState(item.label);
  const [retired, setRetired] = useState(item.retired ?? false);
  const [isSaving, setIsSaving] = useState(false);

  const readOnly = !allows(can.equipmentClasses.write);
  const problem = classEditProblem({ classKey: item.classKey, label, classes });
  const isDirty = label.trim() !== item.label || retired !== (item.retired ?? false);

  async function handleSave() {
    if (problem || isSaving) return;
    setIsSaving(true);
    await save({ classKey: item.classKey, label: label.trim(), ...(retired && { retired: true }) });
    setIsSaving(false);
  }

  const id = (name: string) => `class-${name}-${item.classKey}`;
  return (
    <div className="flex flex-col gap-3">
      <DetailField id={id("label")} label="Name">
        <Input id={id("label")} value={label} disabled={readOnly} onChange={(e) => setLabel(e.target.value)} />
      </DetailField>
      <RetiredField id={id("retired")} checked={retired} onChange={setRetired} disabled={readOnly} />
      <DetailProblem problem={problem} />
      {!readOnly && (
        <Button type="button" variant="primary" disabled={!!problem || !isDirty || isSaving} onClick={handleSave}>
          Save
        </Button>
      )}
      <div className="flex justify-end gap-2">
        <MergeClassButton item={item} />
        <DeleteButton entity="equipmentClass" itemKey={item.classKey} label={item.label} />
      </div>
    </div>
  );
}
