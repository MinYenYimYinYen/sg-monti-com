"use client";

import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { TreeList, type TreeDropTarget } from "@/app/maintenance/inbox/_components/TreeList";
import { equipmentDropProblem, equipmentReparentParams } from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { buildTreeRows } from "@/app/maintenance/inbox/_lib/treeLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { revealEquipment } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";

/**
 * The equipment as a tree: what a piece is carried by is its parent. Drag a row onto another piece
 * to move it there, or onto the top-level strip to take it out. The selection follows the last
 * equipment chosen for an issue.
 */
export function ManageEquipment({ saveEquipment }: { saveEquipment: (params: SaveEquipmentParams) => Promise<boolean> }) {
  const dispatch = useAppDispatch();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedEquipmentKey);
  const expanded = useSelector(inboxWorkspaceSelect.expanded).equipment;
  const query = useSelector(inboxWorkspaceSelect.filter).equipment;
  const showRetired = useSelector(inboxWorkspaceSelect.showRetired);

  const rows = useMemo(
    () =>
      buildTreeRows({
        items: equipment.map((item) => ({
          key: item.equipmentKey,
          parentKey: item.parentEquipmentKey,
          label: item.x.label,
          retired: item.retired,
          issues: item.issues.length,
          work: item.work.length,
        })),
        expanded: new Set(expanded),
        query,
        showRetired,
        selectedKey,
      }),
    [equipment, expanded, query, showRetired, selectedKey],
  );

  const targetKey = (target: TreeDropTarget) => (target ? target.key : null);

  async function handleDrop(dragKey: string, target: TreeDropTarget) {
    const item = equipment.find((candidate) => candidate.equipmentKey === dragKey);
    if (!item) return;
    const parentKey = targetKey(target) ?? undefined;
    if (!(await saveEquipment(equipmentReparentParams(item, parentKey)))) return;
    dispatch(inboxWorkspaceActions.selectEquipment(dragKey));
    dispatch(revealEquipment(dragKey));
  }

  return (
    <TreeList
      rows={rows}
      selectedKey={selectedKey}
      onSelect={(key) => dispatch(inboxWorkspaceActions.selectEquipment(key))}
      onToggle={(key) => dispatch(inboxWorkspaceActions.toggleExpanded({ tab: "equipment", key }))}
      emptyText={query ? "Nothing matches." : "No equipment yet."}
      drag={
        allows(can.equipment.write)
          ? {
              canDrop: (dragKey, target) =>
                equipmentDropProblem({ dragKey, targetKey: targetKey(target), equipment }) === null,
              onDrop: handleDrop,
              topLabel: "Drop here to take it out of other equipment",
            }
          : undefined
      }
    />
  );
}
