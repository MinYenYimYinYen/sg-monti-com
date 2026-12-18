import type { EquipmentClassDoc } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { PartDoc } from "@/app/equipment/part/PartTypes";
import type { EquipmentDoc } from "@/app/equipment/equipment/EquipmentTypes";
import type { MaintenanceRequestDoc } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import type { MaintenanceIssueDoc } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";

// Plain stored docs for the graph builder. Each takes only the fields a test states; the keys are
// readable strings, not UUIDs, because the builder never parses them.

const stamps = { createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };

export function classDoc(overrides: Pick<EquipmentClassDoc, "classKey" | "label">): EquipmentClassDoc {
  return { ...stamps, ...overrides };
}

export function partDoc(
  overrides: Pick<PartDoc, "partKey" | "classKey" | "name"> & Partial<PartDoc>,
): PartDoc {
  return { ...stamps, brands: [], ...overrides };
}

export function equipmentDoc(
  overrides: Pick<EquipmentDoc, "equipmentKey" | "classKey" | "equipmentId"> & Partial<EquipmentDoc>,
): EquipmentDoc {
  return { ...stamps, ...overrides };
}

export function requestDoc(
  overrides: Pick<MaintenanceRequestDoc, "requestId"> & Partial<MaintenanceRequestDoc>,
): MaintenanceRequestDoc {
  return { ...stamps, techComment: "", reportedBySaId: "sa-1", ...overrides };
}

export function issueDoc(
  overrides: Pick<MaintenanceIssueDoc, "issueId" | "requestId"> & Partial<MaintenanceIssueDoc>,
): MaintenanceIssueDoc {
  return { ...stamps, issueComment: "", partWork: [], ...overrides };
}
