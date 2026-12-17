import type { Part, PartWorkEntry } from "@/app/equipment/graph/graphTypes";
import { workIncludingChildren, workSince } from "@/app/equipment/graph/_lib/workTree";

export class PartUtils {
  constructor(private readonly part: Omit<Part, "x">) {}

  /** "How often have I replaced this swivel in six months?" is `workSince(date)` filtered by `workType`. */
  workSince(date: string): PartWorkEntry[] {
    return workSince({ work: this.part.work, date });
  }

  /** An assembly's own work plus every nested part's (the reel and each swivel job). */
  workIncludingChildren(): PartWorkEntry[] {
    return workIncludingChildren({ node: this.part });
  }
}
