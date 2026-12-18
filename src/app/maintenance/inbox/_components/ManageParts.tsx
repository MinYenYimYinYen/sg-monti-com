"use client";

import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";
import { TreeList, type TreeDropTarget } from "@/app/maintenance/inbox/_components/TreeList";
import {
  partDropProblem,
  partReparentParams,
  type PartDropTarget,
} from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { buildTreeRows, classHeaderKey } from "@/app/maintenance/inbox/_lib/treeLogic";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { revealPart } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";

/**
 * The parts as a tree under a header per class: a part sits in the part it belongs to. Drag a part
 * onto another part of its class, onto its class header, or onto the top-level strip. A part never
 * leaves its class. The selection follows the last part chosen.
 */
export function ManageParts({ savePart }: { savePart: (params: SavePartParams) => Promise<boolean> }) {
  const dispatch = useAppDispatch();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const parts = useSelector(equipmentGraphSelect.parts);
  const selectedKey = useSelector(inboxWorkspaceSelect.selectedPartKey);
  const expanded = useSelector(inboxWorkspaceSelect.expanded).parts;
  const query = useSelector(inboxWorkspaceSelect.filter).parts;
  const showRetired = useSelector(inboxWorkspaceSelect.showRetired);

  const rows = useMemo(
    () =>
      buildTreeRows({
        items: parts.map((part) => ({
          key: part.partKey,
          parentKey: part.parentPartKey,
          label: part.name,
          retired: part.retired,
          headerKey: classHeaderKey(part.classKey),
          headerLabel: part.class.label,
          issues: part.issues.length,
          work: part.work.length,
        })),
        expanded: new Set(expanded),
        query,
        showRetired,
        selectedKey,
      }),
    [parts, expanded, query, showRetired, selectedKey],
  );

  function toPartTarget(target: TreeDropTarget): PartDropTarget {
    if (!target) return { kind: "top" };
    if (target.kind === "node") return { kind: "part", key: target.key };
    // A header row is one class's: find which by its key.
    const classKey = parts.find((part) => classHeaderKey(part.classKey) === target.key)?.classKey ?? "";
    return { kind: "class", classKey };
  }

  async function handleDrop(dragKey: string, target: TreeDropTarget) {
    const item = parts.find((part) => part.partKey === dragKey);
    if (!item) return;
    const dropTarget = toPartTarget(target);
    const parentKey = dropTarget.kind === "part" ? dropTarget.key : undefined;
    if (!(await savePart(partReparentParams(item, parentKey)))) return;
    dispatch(inboxWorkspaceActions.selectPart(dragKey));
    dispatch(revealPart(dragKey));
  }

  return (
    <TreeList
      rows={rows}
      selectedKey={selectedKey}
      onSelect={(key) => dispatch(inboxWorkspaceActions.selectPart(key))}
      onToggle={(key) => dispatch(inboxWorkspaceActions.toggleExpanded({ tab: "parts", key }))}
      emptyText={query ? "Nothing matches." : "No parts yet."}
      drag={
        allows(can.parts.write)
          ? {
              canDrop: (dragKey, target) => partDropProblem({ dragKey, target: toPartTarget(target), parts }) === null,
              onDrop: handleDrop,
              topLabel: "Drop here to make it a top-level part",
            }
          : undefined
      }
    />
  );
}
