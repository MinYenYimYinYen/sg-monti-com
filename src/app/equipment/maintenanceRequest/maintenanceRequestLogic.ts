import type { MaintenanceRequestStatus } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

/**
 * Why a request cannot move from `current` to `next`, or null when it can. Staying where it is is
 * allowed (a repeat click changes nothing). Forward through submitted, acknowledged, closed, with
 * two exceptions: a note may be closed straight from submitted, and a closed request may be
 * re-opened, which puts it back to acknowledged (it was read, so it is never "submitted" again).
 */
export function statusMoveProblem(
  current: MaintenanceRequestStatus | undefined,
  next: MaintenanceRequestStatus,
): string | null {
  const from = current ?? "submitted";
  if (from === next) return null;
  if (next === "submitted") return "A request cannot go back to submitted.";
  return null;
}

/** True when moving from `current` to `next` re-opens a closed request. */
export function isReopening(current: MaintenanceRequestStatus | undefined, next: MaintenanceRequestStatus): boolean {
  return current === "closed" && next === "acknowledged";
}
