"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { SelectableList } from "@/app/maintenance/inbox/_components/SelectableList";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";

/** The equipment classes. The selection follows the class of the last pick for an issue. */
export function ManageClasses() {
  const dispatch = useAppDispatch();
  const classes = useSelector(equipmentClassSelect.docs);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedClassKey);
  const selected = useSelector(inboxWorkspaceSelect.selectedClass);

  const items = classes
    .map((item) => ({ key: item.classKey, label: item.label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="flex flex-col gap-3">
      <SelectableList
        items={items}
        selectedKey={selectedKey}
        onSelect={(key) => dispatch(inboxWorkspaceActions.selectClass(key))}
        emptyText="No classes yet."
      />
      {selected && <p className="border-t border-border pt-2 text-sm font-medium">{selected.label}</p>}
    </div>
  );
}
