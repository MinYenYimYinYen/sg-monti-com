import { describe, expect, it } from "vitest";
import { assessDeletion, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import { makeFakeRegistry } from "./relationalDeleteTestHelpers";

// A record that is its own child: a part under a part, equipment under equipment. The equipment
// delete graph relies on this (src/app/equipment/deletion/equipmentDeletionRegistry.ts).

type Name = "part" | "issue";

function partsRegistry({ partChildren, issueLinks = {} }: { partChildren: Record<string, string[]>; issueLinks?: Record<string, string[]> }) {
  return makeFakeRegistry<Name>({
    entities: {
      part: {
        children: [
          { entity: "part", rule: "cascade", linksByParentKey: partChildren },
          { entity: "issue", rule: "block", linksByParentKey: issueLinks },
        ],
      },
      issue: {},
    },
  });
}

describe("relationalDelete: a record that is its own child", () => {
  it("cascades every level of nesting, children before parents", async () => {
    const { registry, deletions } = partsRegistry({ partChildren: { reel: ["swivel"], swivel: ["o-ring"] } });

    const result = await executeDeletion({ registry, entity: "part", keys: ["reel"] });

    expect(result.ok).toBe(true);
    expect(deletions.map((step) => step.keys)).toEqual([["o-ring"], ["swivel"], ["reel"]]);
  });

  it("counts the nested records as cascades, without counting the target", async () => {
    const { registry } = partsRegistry({ partChildren: { reel: ["swivel", "hose"], swivel: ["o-ring"] } });

    const assessment = await assessDeletion({ registry, entity: "part", keys: ["reel"] });

    expect(assessment).toEqual({ cascades: [{ entity: "part", label: "parts", count: 3 }], blockers: [] });
  });

  it("ends on a cycle instead of looping, and plans each record once", async () => {
    // Bad data: a is under b and b is under a. The delete must still terminate.
    const { registry, deletions } = partsRegistry({ partChildren: { a: ["b"], b: ["a"] } });

    const result = await executeDeletion({ registry, entity: "part", keys: ["a"] });

    expect(result.ok).toBe(true);
    expect(deletions.flatMap((step) => step.keys).sort()).toEqual(["a", "b"]);
  });

  it("is blocked by history on a nested record, and deletes nothing", async () => {
    const { registry, deletions } = partsRegistry({
      partChildren: { reel: ["swivel"] },
      issueLinks: { swivel: ["issue1", "issue2"] },
    });

    const result = await executeDeletion({ registry, entity: "part", keys: ["reel"] });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.assessment.blockers).toEqual([{ entity: "issue", label: "issues", count: 2 }]);
    expect(deletions).toEqual([]);
  });
});
