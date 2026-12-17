import type { MaintenanceIssue } from "@/app/equipment/graph/graphTypes";

export class IssueUtils {
  constructor(private readonly issue: Omit<MaintenanceIssue, "x">) {}

  get isClosed(): boolean {
    return this.issue.closedOn !== undefined;
  }

  /** Every issue has a class (through its equipment or its own `classKey`); blank only if not loaded. */
  get classLabel(): string {
    return this.issue.class?.label ?? "";
  }

  /** For Kevin's table. Empty for an issue that names a class and no equipment. */
  get equipmentLabel(): string {
    return this.issue.equipment?.x.label ?? "";
  }

  get partName(): string {
    return this.issue.part?.name ?? "";
  }
}
