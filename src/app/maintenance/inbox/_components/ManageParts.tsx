"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { SelectableList } from "@/app/maintenance/inbox/_components/SelectableList";
import { partPathLabel } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";

/** The parts of every class, listed by path under the class's label. The selection follows the last part chosen. */
export function ManageParts() {
  const dispatch = useAppDispatch();
  const parts = useSelector(equipmentGraphSelect.parts);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedPartKey);
  const selected = useSelector(inboxWorkspaceSelect.selectedPart);

  const items = parts
    .map((part) => ({ key: part.partKey, label: `${part.class.label}: ${partPathLabel(part)}` }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="flex flex-col gap-3">
      <SelectableList
        items={items}
        selectedKey={selectedKey}
        onSelect={(key) => dispatch(inboxWorkspaceActions.selectPart(key))}
        emptyText="No parts yet."
      />
      {selected && <p className="border-t border-border pt-2 text-sm font-medium">{partPathLabel(selected)}</p>}
    </div>
  );
}
