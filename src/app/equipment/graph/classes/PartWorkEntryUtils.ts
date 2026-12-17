import type { PartWorkEntry } from "@/app/equipment/graph/graphTypes";

export class PartWorkEntryUtils {
  constructor(private readonly entry: Omit<PartWorkEntry, "x">) {}

  /** Drives the work-entry warning. Never a save error. False when the line names no equipment. */
  get isClassMismatch(): boolean {
    const { equipment, part } = this.entry;
    return equipment !== null && part.classKey !== equipment.classKey;
  }
}
