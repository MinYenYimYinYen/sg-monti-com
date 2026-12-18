import { PART_WORK_TYPES } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import type {
  MaintenanceIssueDoc,
  PartWork,
  PartWorkType,
  SaveMaintenanceIssueParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

/**
 * What is wrong with a work line's vendor and price for its type, in words, or null when they fit:
 * a field the type does not take, or one it requires and lacks. A line with no type yet takes
 * neither. Shared by the form and the server, so neither accepts what the other refuses.
 */
export function workFieldProblem({
  workType,
  hasVendor,
  hasPrice,
}: {
  workType: PartWorkType | undefined;
  hasVendor: boolean;
  hasPrice: boolean;
}): string | null {
  if (!workType) {
    return hasVendor || hasPrice ? "Choose what was done before giving a vendor or price." : null;
  }
  const { label, vendor, price } = PART_WORK_TYPES[workType];
  if (vendor === "none" && hasVendor) return `${label} does not take a vendor.`;
  if (price === "none" && hasPrice) return `${label} does not take a price.`;
  if (vendor === "required" && !hasVendor) return `${label} needs a vendor.`;
  if (price === "required" && !hasPrice) return `${label} needs a price.`;
  return null;
}

/** True once Kevin has said what was done. A line without it only names the problem part so far. */
export function isWorkDone<T extends { workType?: PartWorkType }>(line: T): line is T & { workType: PartWorkType } {
  return line.workType !== undefined;
}

/**
 * Why an issue cannot be closed yet, or null: every part named must have what was done chosen. An
 * issue with no lines can be closed (a duplicate, or nothing to do).
 */
export function issueCloseProblem(issue: Pick<MaintenanceIssueDoc, "partWork">): string | null {
  return issue.partWork.every(isWorkDone) ? null : "Choose what was done for every part before closing.";
}

type IssueContent = Pick<MaintenanceIssueDoc, "equipmentKey" | "classKey" | "issueComment" | "partWork">;

export function isSamePartWork(a: PartWork, b: PartWork): boolean {
  return (
    a.partKey === b.partKey &&
    a.equipmentKey === b.equipmentKey &&
    a.workType === b.workType &&
    a.vendor === b.vendor &&
    a.price === b.price &&
    a.performedOn === b.performedOn &&
    a.partWorkComment === b.partWorkComment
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
    stored.issueComment === incoming.issueComment &&
    stored.partWork.length === incoming.partWork.length &&
    stored.partWork.every((work, index) => isSamePartWork(work, incoming.partWork[index]))
  );
}

/** Every distinct equipment key and part key a save points at, through the issue and its work lines. */
export function collectReferencedKeys(
  params: Pick<SaveMaintenanceIssueParams, "equipmentKey" | "partWork">,
): { equipmentKeys: string[]; partKeys: string[] } {
  const equipmentKeys = [params.equipmentKey, ...params.partWork.map((work) => work.equipmentKey)];
  const partKeys = params.partWork.map((work) => work.partKey);
  return {
    equipmentKeys: [...new Set(equipmentKeys.filter((key): key is string => key !== undefined))],
    partKeys: [...new Set(partKeys)],
  };
}
