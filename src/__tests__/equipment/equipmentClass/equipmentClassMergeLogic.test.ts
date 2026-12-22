import { describe, expect, it } from "vitest";
import { classMergeCheck, classMergeImpact } from "@/app/equipment/equipmentClass/equipmentClassMergeLogic";

const classes = [
  { classKey: "spray", label: "Spray Rig" },
  { classKey: "sprayer", label: "Sprayer" },
];

function equipment(equipmentKey: string, classKey: string, equipmentId: number) {
  return { equipmentKey, classKey, equipmentId };
}

function part(partKey: string, classKey: string, name: string, parentPartKey?: string) {
  return { partKey, classKey, name, ...(parentPartKey ? { parentPartKey } : {}) };
}

describe("classMergeCheck", () => {
  it("allows classes that share nothing", () => {
    const check = classMergeCheck({
      fromKey: "sprayer",
      intoKey: "spray",
      classes,
      equipment: [equipment("a", "spray", 1), equipment("b", "sprayer", 2)],
      parts: [part("p1", "spray", "Hose Reel"), part("p2", "sprayer", "Pump")],
    });
    expect(check).toEqual({ problem: null, clashes: [] });
  });

  it("refuses itself and a missing class", () => {
    const args = { classes, equipment: [], parts: [] };
    expect(classMergeCheck({ fromKey: "spray", intoKey: "spray", ...args }).problem).toMatch(/itself/);
    expect(classMergeCheck({ fromKey: "spray", intoKey: "nope", ...args }).problem).toMatch(/no longer exists/);
  });

  it("lists shop numbers both classes use", () => {
    const check = classMergeCheck({
      fromKey: "sprayer",
      intoKey: "spray",
      classes,
      equipment: [equipment("a", "spray", 1), equipment("b", "sprayer", 1), equipment("c", "sprayer", 2)],
      parts: [],
    });
    expect(check.problem).toMatch(/1 shop number/);
    expect(check.clashes).toEqual([
      { kind: "equipment", moveKey: "b", keepKey: "a", label: "Sprayer 1 and Spray Rig 1" },
    ]);
  });

  it("lists top-level part names both classes use, ignoring case, but not sub-parts", () => {
    const check = classMergeCheck({
      fromKey: "sprayer",
      intoKey: "spray",
      classes,
      equipment: [],
      parts: [
        part("p1", "spray", "Hose Reel"),
        part("p2", "sprayer", "hose reel"),
        part("p3", "sprayer", "Swivel", "p2"),
        part("p4", "spray", "Swivel", "p1"),
      ],
    });
    expect(check.problem).toMatch(/1 top-level part name/);
    expect(check.clashes).toEqual([{ kind: "part", moveKey: "p2", keepKey: "p1", label: "hose reel" }]);
  });

});

describe("classMergeImpact", () => {
  it("collects what would move and counts class-only issues", () => {
    expect(
      classMergeImpact({
        fromKey: "sprayer",
        equipment: [equipment("a", "spray", 1), equipment("b", "sprayer", 2)],
        parts: [part("p1", "sprayer", "Pump"), part("p2", "spray", "Hose")],
        issues: [{ classKey: "sprayer" }, { classKey: "spray" }, {}],
      }),
    ).toEqual({ equipmentKeys: ["b"], partKeys: ["p1"], issues: 1 });
  });
});
