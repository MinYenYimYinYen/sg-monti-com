import type { MaintenanceRequest } from "@/app/equipment/graph/graphTypes";

export type RequestDisplayStatus = "submitted" | "acknowledged" | "in process" | "closed";

export class RequestUtils {
  constructor(private readonly request: Omit<MaintenanceRequest, "x">) {}

  /**
   * The stored status (missing reads as "submitted"), except that an acknowledged request with at
   * least one issue is "in process". That one is inferred, never saved.
   */
  get status(): RequestDisplayStatus {
    const stored = this.request.status ?? "submitted";
    if (stored === "acknowledged" && this.request.issues.length > 0) return "in process";
    return stored;
  }

  /** True while any issue is still open. Closing the request waits for this to be false. */
  get hasOpenIssues(): boolean {
    return this.request.issues.some((issue) => !issue.x.isClosed);
  }

  /** True when there are issues and all are closed: the cue to offer closing the request. */
  get allIssuesClosed(): boolean {
    const { issues } = this.request;
    return issues.length > 0 && issues.every((issue) => issue.x.isClosed);
  }
}
