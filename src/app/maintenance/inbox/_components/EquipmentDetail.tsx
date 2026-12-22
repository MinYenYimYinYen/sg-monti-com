"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { Equipment } from "@/app/equipment/graph/graphTypes";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import { DetailField, DetailProblem, RetiredField } from "@/app/maintenance/inbox/_components/DetailField";
import {
  equipmentEditProblem,
  parentCandidates,
  parseEquipmentNumber,
} from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { DeleteButton } from "@/app/maintenance/inbox/_components/DeleteButton";
import { MergeEquipmentButton } from "@/app/maintenance/inbox/_components/MergeEquipmentButton";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import { Input } from "@/style/components/input";

type EquipmentDetailProps = {
  item: Equipment;
  save: (params: SaveEquipmentParams) => Promise<boolean>;
};

/**
 * Edits one piece of equipment: number, model, serial, what carries it, and retired. The class
 * never changes. A save sends the whole record, because an optional property left out is removed.
 * The parent only lists equipment that is not this one or inside it. Render with `key` set to the
 * equipment key so a new selection starts a fresh draft.
 */
export function EquipmentDetail({ item, save }: EquipmentDetailProps) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const equipment = useSelector(equipmentGraphSelect.equipment);

  const [numberText, setNumberText] = useState(String(item.equipmentId));
  const [modelNumber, setModelNumber] = useState(item.modelNumber ?? "");
  const [serialNumber, setSerialNumber] = useState(item.serialNumber ?? "");
  const [parentKey, setParentKey] = useState(item.parentEquipmentKey ?? "");
  const [retired, setRetired] = useState(item.retired ?? false);
  const [isSaving, setIsSaving] = useState(false);

  const readOnly = !allows(can.equipment.write);
  const parentOptions = parentCandidates(
    item.equipmentKey,
    equipment.map((other) => ({
      key: other.equipmentKey,
      parentKey: other.parentEquipmentKey,
      label: other.x.label,
      retired: other.retired,
    })),
  )
    .filter((other) => !other.retired || other.key === parentKey)
    .map((other) => ({ value: other.key, label: other.label }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  const problem = equipmentEditProblem({
    equipmentKey: item.equipmentKey,
    classKey: item.classKey,
    numberText,
    equipment,
  });
  const isDirty =
    parseEquipmentNumber(numberText) !== item.equipmentId ||
    modelNumber.trim() !== (item.modelNumber ?? "") ||
    serialNumber.trim() !== (item.serialNumber ?? "") ||
    parentKey !== (item.parentEquipmentKey ?? "") ||
    retired !== (item.retired ?? false);

  async function handleSave() {
    if (problem || isSaving) return;
    setIsSaving(true);
    await save({
      equipmentKey: item.equipmentKey,
      classKey: item.classKey,
      equipmentId: parseEquipmentNumber(numberText),
      ...(modelNumber.trim() && { modelNumber: modelNumber.trim() }),
      ...(serialNumber.trim() && { serialNumber: serialNumber.trim() }),
      ...(parentKey && { parentEquipmentKey: parentKey }),
      ...(retired && { retired: true }),
    });
    setIsSaving(false);
  }

  const id = (name: string) => `equipment-${name}-${item.equipmentKey}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">
        {item.class.label} <span className="text-muted-foreground">(class stays the same)</span>
      </p>
      <DetailField id={id("number")} label="Number">
        <Input
          id={id("number")}
          inputMode="numeric"
          value={numberText}
          disabled={readOnly}
          onChange={(e) => setNumberText(e.target.value)}
        />
      </DetailField>
      <DetailField id={id("model")} label="Model number">
        <Input id={id("model")} value={modelNumber} disabled={readOnly} onChange={(e) => setModelNumber(e.target.value)} />
      </DetailField>
      <DetailField id={id("serial")} label="Serial number">
        <Input id={id("serial")} value={serialNumber} disabled={readOnly} onChange={(e) => setSerialNumber(e.target.value)} />
      </DetailField>
      <DetailField id={id("parent")} label="Carried by">
        <Combobox
          id={id("parent")}
          options={parentOptions}
          value={parentKey}
          onChange={setParentKey}
          placeholder="Nothing (stands alone)"
          allowClear
          disabled={readOnly}
        />
      </DetailField>
      <RetiredField id={id("retired")} checked={retired} onChange={setRetired} disabled={readOnly} />
      <DetailProblem problem={problem} />
      {!readOnly && (
        <Button type="button" variant="primary" disabled={!!problem || !isDirty || isSaving} onClick={handleSave}>
          Save
        </Button>
      )}
      <div className="flex justify-end gap-2">
        <MergeEquipmentButton item={item} />
        <DeleteButton entity="equipment" itemKey={item.equipmentKey} label={item.x.label} />
      </div>
    </div>
  );
}
