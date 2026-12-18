import type { MaintenanceRequestStatus } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

/**
 * Why a request cannot move from `current` to `next`, or null when it can. Staying where it is is
 * allowed (a repeat click changes nothing). Forward only: submitted, acknowledged, closed. A note
 * may be closed straight from submitted.
 */
export function statusMoveProblem(
  current: MaintenanceRequestStatus | undefined,
  next: MaintenanceRequestStatus,
): string | null {
  const from = current ?? "submitted";
  if (from === next) return null;
  if (from === "closed") return "This request is closed.";
  if (next === "submitted") return "A request cannot go back to submitted.";
  return null;
}
