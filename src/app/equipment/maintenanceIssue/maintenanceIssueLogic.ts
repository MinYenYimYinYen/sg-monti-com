import type {
  MaintenanceIssueDoc,
  PartWork,
  SaveMaintenanceIssueParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

type IssueContent = Pick<
  MaintenanceIssueDoc,
  "equipmentKey" | "classKey" | "partKey" | "shopComment" | "closedOn" | "partWork"
>;

function isSamePartWork(a: PartWork, b: PartWork): boolean {
  return (
    a.partKey === b.partKey &&
    a.equipmentKey === b.equipmentKey &&
    a.workType === b.workType &&
    a.vendor === b.vendor &&
    a.price === b.price &&
    a.performedOn === b.performedOn
  );
}

/**
 * True when saving `incoming` would change nothing that is stored. The save op skips the write in
 * that case so `updatedAt` only moves when the content did.
 */
export function isSameIssueContent({
  stored,
  incoming,
}: {
  stored: IssueContent;
  incoming: Pick<SaveMaintenanceIssueParams, keyof IssueContent>;
}): boolean {
  return (
    stored.equipmentKey === incoming.equipmentKey &&
    stored.classKey === incoming.classKey &&
    stored.partKey === incoming.partKey &&
    stored.shopComment === incoming.shopComment &&
    stored.closedOn === incoming.closedOn &&
    stored.partWork.length === incoming.partWork.length &&
    stored.partWork.every((work, index) => isSamePartWork(work, incoming.partWork[index]))
  );
}

/** Every distinct equipment key and part key a save points at, through the issue and its work lines. */
export function collectReferencedKeys(
  params: Pick<SaveMaintenanceIssueParams, "equipmentKey" | "partKey" | "partWork">,
): { equipmentKeys: string[]; partKeys: string[] } {
  const equipmentKeys = [params.equipmentKey, ...params.partWork.map((work) => work.equipmentKey)];
  const partKeys = [params.partKey, ...params.partWork.map((work) => work.partKey)];
  return {
    equipmentKeys: [...new Set(equipmentKeys.filter((key): key is string => key !== undefined))],
    partKeys: [...new Set(partKeys.filter((key): key is string => key !== undefined))],
  };
}
