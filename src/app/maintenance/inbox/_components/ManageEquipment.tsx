"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { SelectableList } from "@/app/maintenance/inbox/_components/SelectableList";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";

/** The equipment list. The selection follows the last equipment chosen for an issue. */
export function ManageEquipment() {
  const dispatch = useAppDispatch();
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedEquipmentKey);
  const selected = useSelector(inboxWorkspaceSelect.selectedEquipment);

  const items = equipment
    .map((item) => ({ key: item.equipmentKey, label: item.x.label }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  return (
    <div className="flex flex-col gap-3">
      <SelectableList
        items={items}
        selectedKey={selectedKey}
        onSelect={(key) => dispatch(inboxWorkspaceActions.selectEquipment(key))}
        emptyText="No equipment yet."
      />
      {selected && <p className="border-t border-border pt-2 text-sm font-medium">{selected.x.label}</p>}
    </div>
  );
}
