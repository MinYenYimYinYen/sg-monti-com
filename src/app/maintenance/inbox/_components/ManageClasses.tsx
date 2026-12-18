"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { SelectableList } from "@/app/maintenance/inbox/_components/SelectableList";
import { usageHint } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { filterOptions } from "@/style/components/filterOptions";

/** The equipment classes, a flat list (they do not nest). The selection follows the class of the last pick for an issue. */
export function ManageClasses() {
  const dispatch = useAppDispatch();
  const classes = useSelector(equipmentClassSelect.docs);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedClassKey);
  const query = useSelector(inboxWorkspaceSelect.filter).classes;
  const showRetired = useSelector(inboxWorkspaceSelect.showRetired);

  const issuesByClass = useSelector(equipmentGraphSelect.issuesByClass);
  const workByClass = useSelector(equipmentGraphSelect.workByClass);

  const shown = classes.filter((item) => !item.retired || showRetired || item.classKey === selectedKey);
  const items = shown
    .map((item) => ({
      key: item.classKey,
      label: item.retired ? `${item.label} (retired)` : item.label,
      hint: usageHint({
        issues: issuesByClass.get(item.classKey)?.length ?? 0,
        work: workByClass.get(item.classKey)?.length ?? 0,
      }),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const filtered = filterOptions(
    items.map((item) => ({ value: item.key, label: item.label })),
    query,
  );
  const visibleKeys = new Set(filtered.map((option) => option.value));

  return (
    <SelectableList
      items={items.filter((item) => visibleKeys.has(item.key))}
      selectedKey={selectedKey}
      onSelect={(key) => dispatch(inboxWorkspaceActions.selectClass(key))}
      emptyText={query ? "Nothing matches." : "No classes yet."}
    />
  );
}
