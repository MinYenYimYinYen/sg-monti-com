"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { Part } from "@/app/equipment/graph/graphTypes";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";
import { DetailField, DetailProblem, RetiredField } from "@/app/maintenance/inbox/_components/DetailField";
import { partPathLabel } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { parentCandidates, partEditProblem } from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { DeleteButton } from "@/app/maintenance/inbox/_components/DeleteButton";
import { MergePartButton } from "@/app/maintenance/inbox/_components/MergePartButton";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import { Input } from "@/style/components/input";

type PartDetailProps = {
  item: Part;
  save: (params: SavePartParams) => Promise<boolean>;
};

/**
 * Edits a part: name, the part it sits in, and retired. The class never changes and the parent must
 * share it. A save sends the whole record. Render with `key` set to the part key.
 */
export function PartDetail({ item, save }: PartDetailProps) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const parts = useSelector(equipmentGraphSelect.parts);

  const [name, setName] = useState(item.name);
  const [parentKey, setParentKey] = useState(item.parentPartKey ?? "");
  const [retired, setRetired] = useState(item.retired ?? false);
  const [isSaving, setIsSaving] = useState(false);

  const readOnly = !allows(can.parts.write);
  const sameClass = parts.filter((part) => part.classKey === item.classKey);
  const parentOptions = parentCandidates(
    item.partKey,
    sameClass.map((part) => ({ key: part.partKey, parentKey: part.parentPartKey, part })),
  )
    .filter(({ part }) => !part.retired || part.partKey === parentKey)
    .map(({ part }) => ({ value: part.partKey, label: partPathLabel(part) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const problem = partEditProblem({
    partKey: item.partKey,
    classKey: item.classKey,
    name,
    parentPartKey: parentKey || undefined,
    parts,
  });
  const isDirty =
    name.trim() !== item.name || parentKey !== (item.parentPartKey ?? "") || retired !== (item.retired ?? false);

  async function handleSave() {
    if (problem || isSaving) return;
    setIsSaving(true);
    await save({
      partKey: item.partKey,
      classKey: item.classKey,
      name: name.trim(),
      ...(parentKey && { parentPartKey: parentKey }),
      ...(retired && { retired: true }),
    });
    setIsSaving(false);
  }

  const id = (field: string) => `part-${field}-${item.partKey}`;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">
        {item.class.label} <span className="text-muted-foreground">(class stays the same)</span>
      </p>
      <DetailField id={id("name")} label="Name">
        <Input id={id("name")} value={name} disabled={readOnly} onChange={(e) => setName(e.target.value)} />
      </DetailField>
      <DetailField id={id("parent")} label="Sits in">
        <Combobox
          id={id("parent")}
          options={parentOptions}
          value={parentKey}
          onChange={setParentKey}
          placeholder="Nothing (a top-level part)"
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
        <MergePartButton item={item} />
        <DeleteButton entity="part" itemKey={item.partKey} label={partPathLabel(item)} />
      </div>
    </div>
  );
}
