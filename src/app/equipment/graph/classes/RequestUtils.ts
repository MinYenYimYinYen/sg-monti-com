import type { MaintenanceRequest } from "@/app/equipment/graph/graphTypes";

export type RequestStatus = "new" | "open" | "closed";

export class RequestUtils {
  constructor(private readonly request: Omit<MaintenanceRequest, "x">) {}

  /**
   * Derived, never stored: "new" until Kevin splits it into issues, "open" while any issue is open,
   * "closed" once every issue is.
   */
  get status(): RequestStatus {
    const { issues } = this.request;
    if (issues.length === 0) return "new";
    return issues.every((issue) => issue.x.isClosed) ? "closed" : "open";
  }
}
