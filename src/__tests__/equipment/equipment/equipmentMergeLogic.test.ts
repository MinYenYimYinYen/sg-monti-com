import { describe, expect, it } from "vitest";
import { equipmentMergeCheck, equipmentMergeImpact } from "@/app/equipment/equipment/equipmentMergeLogic";

const truck = "truck";
const toro = "toro";
const classes = [
  { classKey: truck, label: "Truck" },
  { classKey: toro, label: "Toro" },
];

function item(equipmentKey: string, classKey: string, equipmentId: number, parentEquipmentKey?: string) {
  return { equipmentKey, classKey, equipmentId, ...(parentEquipmentKey ? { parentEquipmentKey } : {}) };
}

describe("equipmentMergeCheck", () => {
  it("allows two pieces of one class with nothing in the way", () => {
    const equipment = [item("t8", truck, 8), item("t80", truck, 80)];
    expect(equipmentMergeCheck({ fromKey: "t80", intoKey: "t8", equipment, classes })).toEqual({
      problem: null,
      clashes: [],
    });
  });

  it("refuses itself, a missing piece and another class", () => {
    const equipment = [item("t8", truck, 8), item("r1", toro, 1)];
    expect(equipmentMergeCheck({ fromKey: "t8", intoKey: "t8", equipment, classes }).problem).toMatch(/itself/);
    expect(equipmentMergeCheck({ fromKey: "t8", intoKey: "nope", equipment, classes }).problem).toMatch(/no longer exists/);
    expect(equipmentMergeCheck({ fromKey: "t8", intoKey: "r1", equipment, classes }).problem).toMatch(/same class/);
  });

  it("refuses merging into something the piece carries", () => {
    const equipment = [item("t8", truck, 8), item("t9", truck, 9, "t8")];
    expect(equipmentMergeCheck({ fromKey: "t8", intoKey: "t9", equipment, classes }).problem).toMatch(/carries/);
  });

  it("allows merging into the piece that carries it", () => {
    const equipment = [item("t8", truck, 8), item("t9", truck, 9, "t8")];
    expect(equipmentMergeCheck({ fromKey: "t9", intoKey: "t8", equipment, classes }).problem).toBeNull();
  });

  it("lists carried pieces that would meet one of the same number", () => {
    const equipment = [
      item("t8", truck, 8),
      item("t80", truck, 80),
      item("a", toro, 1, "t80"),
      item("b", toro, 1, "t8"),
      item("c", toro, 2, "t80"),
    ];
    const check = equipmentMergeCheck({ fromKey: "t80", intoKey: "t8", equipment, classes });
    expect(check.problem).toMatch(/same number/);
    expect(check.clashes).toEqual([{ kind: "equipment", moveKey: "a", keepKey: "b", label: "Toro 1" }]);
  });
});

describe("equipmentMergeImpact", () => {
  it("counts issues and work lines that name the piece, and what it carries", () => {
    const equipment = [item("t8", truck, 8), item("t80", truck, 80), item("a", toro, 1, "t80")];
    const issues = [
      { equipmentKey: "t80", partWork: [{ equipmentKey: "t80" }, {}] },
      { equipmentKey: "t8", partWork: [{ equipmentKey: "t80" }, { equipmentKey: "t80" }] },
      { equipmentKey: "t8", partWork: [{ equipmentKey: "t8" }] },
    ];
    expect(equipmentMergeImpact({ fromKey: "t80", equipment, issues })).toEqual({
      issues: 2,
      workLines: 3,
      childEquipmentKeys: ["a"],
    });
  });
});
