import { describe, expect, it } from "vitest";
import {
  classEditProblem,
  equipmentDropProblem,
  equipmentEditProblem,
  equipmentReparentParams,
  parentCandidates,
  parseEquipmentNumber,
  partDropProblem,
  partEditProblem,
  partReparentParams,
  type PartDropTarget,
} from "@/app/maintenance/inbox/_lib/manageEditLogic";

describe("parseEquipmentNumber", () => {
  it("reads digits only", () => {
    expect(parseEquipmentNumber(" 8 ")).toBe(8);
    expect(Number.isNaN(parseEquipmentNumber("8A"))).toBe(true);
    expect(Number.isNaN(parseEquipmentNumber("-3"))).toBe(true);
    expect(Number.isNaN(parseEquipmentNumber(""))).toBe(true);
  });
});

describe("parentCandidates", () => {
  const all = [
    { key: "a" },
    { key: "b", parentKey: "a" },
    { key: "c", parentKey: "b" },
    { key: "d" },
  ];

  it("leaves out the record itself and everything under it", () => {
    expect(parentCandidates("b", all).map((item) => item.key)).toEqual(["a", "d"]);
    expect(parentCandidates("d", all).map((item) => item.key)).toEqual(["a", "b", "c"]);
  });
});

describe("equipmentEditProblem", () => {
  const equipment = [
    { equipmentKey: "e8", classKey: "truck", equipmentId: 8 },
    { equipmentKey: "e9", classKey: "truck", equipmentId: 9 },
    { equipmentKey: "t8", classKey: "toro", equipmentId: 8 },
  ];
  const check = (numberText: string) =>
    equipmentEditProblem({ equipmentKey: "e8", classKey: "truck", numberText, equipment });

  it("accepts its own number and a free one", () => {
    expect(check("8")).toBeNull();
    expect(check("10")).toBeNull();
  });

  it("refuses a bad number or one another record of the class has", () => {
    expect(check("0")).not.toBeNull();
    expect(check("8A")).not.toBeNull();
    expect(check("9")).not.toBeNull();
  });
});

describe("classEditProblem", () => {
  const classes = [
    { classKey: "truck", label: "Truck" },
    { classKey: "toro", label: "Toro" },
  ];

  it("refuses an empty label or another class's name, any case", () => {
    expect(classEditProblem({ classKey: "truck", label: "  ", classes })).not.toBeNull();
    expect(classEditProblem({ classKey: "truck", label: "TORO", classes })).not.toBeNull();
  });

  it("accepts its own name, changed case, or a new name", () => {
    expect(classEditProblem({ classKey: "truck", label: "Truck", classes })).toBeNull();
    expect(classEditProblem({ classKey: "truck", label: "truck", classes })).toBeNull();
    expect(classEditProblem({ classKey: "truck", label: "Pickup", classes })).toBeNull();
  });
});

describe("partEditProblem", () => {
  const parts = [
    { partKey: "reel", classKey: "truck", name: "Hose reel" },
    { partKey: "swivel", classKey: "truck", name: "Swivel", parentPartKey: "reel" },
    { partKey: "tire", classKey: "truck", name: "Tire" },
    { partKey: "blade", classKey: "toro", name: "Blade" },
  ];
  const check = (partKey: string, name: string, parentPartKey?: string) =>
    partEditProblem({ partKey, classKey: parts.find((part) => part.partKey === partKey)!.classKey, name, parentPartKey, parts });

  it("refuses an empty name, a > and a sibling's name", () => {
    expect(check("tire", " ")).not.toBeNull();
    expect(check("tire", "A > B")).not.toBeNull();
    expect(check("reel", "tire")).not.toBeNull();
  });

  it("allows the same name under a different parent, and its own name", () => {
    expect(check("tire", "Swivel")).toBeNull();
    expect(check("swivel", "Swivel", "reel")).toBeNull();
    expect(check("tire", "Swivel", "reel")).not.toBeNull();
  });

  it("refuses a parent in another class or a loop", () => {
    expect(check("tire", "Tire", "blade")).not.toBeNull();
    expect(check("reel", "Hose reel", "swivel")).not.toBeNull();
    expect(check("tire", "Tire", "reel")).toBeNull();
  });
});

describe("equipmentDropProblem", () => {
  const equipment = [
    { equipmentKey: "truck", parentEquipmentKey: undefined },
    { equipmentKey: "rig", parentEquipmentKey: "truck" },
    { equipmentKey: "tank", parentEquipmentKey: "rig" },
    { equipmentKey: "other", parentEquipmentKey: undefined },
  ];
  const drop = (dragKey: string, targetKey: string | null) => equipmentDropProblem({ dragKey, targetKey, equipment });

  it("allows a move to other equipment or to the top level", () => {
    expect(drop("rig", "other")).toBeNull();
    expect(drop("rig", null)).toBeNull();
  });

  it("refuses itself, its own descendants, its current parent and a no-op top level", () => {
    expect(drop("truck", "truck")).not.toBeNull();
    expect(drop("truck", "tank")).not.toBeNull();
    expect(drop("rig", "truck")).not.toBeNull();
    expect(drop("truck", null)).not.toBeNull();
  });
});

describe("partDropProblem", () => {
  const parts = [
    { partKey: "reel", classKey: "truck", name: "Hose reel" },
    { partKey: "swivel", classKey: "truck", name: "Swivel", parentPartKey: "reel" },
    { partKey: "tire", classKey: "truck", name: "Tire" },
    { partKey: "bolt", classKey: "truck", name: "Bolt" },
    { partKey: "tire2", classKey: "truck", name: "Tire", parentPartKey: "reel" },
    { partKey: "blade", classKey: "toro", name: "Blade" },
  ];
  const drop = (dragKey: string, target: PartDropTarget) => partDropProblem({ dragKey, target, parts });

  it("allows a move into another part of the class, or to the class's top level", () => {
    expect(drop("bolt", { kind: "part", key: "reel" })).toBeNull();
    expect(drop("swivel", { kind: "class", classKey: "truck" })).toBeNull();
    expect(drop("swivel", { kind: "top" })).toBeNull();
  });

  it("refuses another class, itself, a descendant, no-ops and a name clash", () => {
    expect(drop("tire", { kind: "part", key: "blade" })).not.toBeNull();
    expect(drop("tire", { kind: "class", classKey: "toro" })).not.toBeNull();
    expect(drop("reel", { kind: "part", key: "reel" })).not.toBeNull();
    expect(drop("reel", { kind: "part", key: "swivel" })).not.toBeNull();
    expect(drop("tire", { kind: "class", classKey: "truck" })).not.toBeNull();
    expect(drop("swivel", { kind: "part", key: "reel" })).not.toBeNull();
    // A part with this name already sits there.
    expect(drop("tire", { kind: "part", key: "reel" })).not.toBeNull();
    expect(drop("tire2", { kind: "top" })).not.toBeNull();
  });
});

describe("reparent params", () => {
  it("keeps every other equipment field and drops the parent for the top level", () => {
    const item = { equipmentKey: "e", classKey: "c", equipmentId: 8, modelNumber: "M", serialNumber: "S", retired: true };
    expect(equipmentReparentParams(item, "p")).toEqual({ ...item, parentEquipmentKey: "p" });
    expect(equipmentReparentParams(item, undefined)).toEqual(item);
  });

  it("keeps every other part field and drops the parent for the top level", () => {
    const item = { partKey: "p", classKey: "c", name: "Tire", brands: [{ brand: "X", comments: "" }], retired: true };
    expect(partReparentParams(item, "q")).toEqual({ ...item, parentPartKey: "q" });
    expect(partReparentParams(item, undefined)).toEqual(item);
  });
});
