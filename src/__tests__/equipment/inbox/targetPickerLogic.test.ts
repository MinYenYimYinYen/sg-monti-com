import { describe, expect, it } from "vitest";
import {
  canCreateClass,
  canCreateEquipment,
  canCreatePart,
  chainProblem,
  creationText,
  easyAddEntities,
  findExistingEquipment,
  isSameTarget,
  parseEquipmentText,
  parsePartPath,
  partPathNeedsCreate,
  resolvePartPath,
  nextNumberText,
  partRowsProblem,
  splitColumns,
  targetPrefill,
} from "@/app/maintenance/inbox/_lib/targetPickerLogic";

const classes = [
  { classKey: "truck", label: "Truck" },
  { classKey: "bed", label: "Truck Bed" },
  { classKey: "toro", label: "Toro" },
];

const item = (equipmentKey: string, classKey: string, equipmentId: number, retired = false, parentPath = "") => {
  const label = `${classes.find((c) => c.classKey === classKey)?.label} ${equipmentId}`;
  return { equipmentKey, classKey, equipmentId, retired, x: { label, pathLabel: parentPath ? `${parentPath} > ${label}` : label } };
};

describe("splitColumns", () => {
  const equipment = [item("e12", "truck", 12), item("e2", "truck", 2), item("e9", "truck", 9, true)];

  it("sorts equipment by number and hides retired equipment", () => {
    const { equipmentRows } = splitColumns({ query: "", equipment, classes, selected: null });
    expect(equipmentRows.map((row) => row.label)).toEqual(["Truck 2", "Truck 12"]);
  });

  it("keeps retired equipment that is the current choice", () => {
    const { equipmentRows } = splitColumns({ query: "", equipment, classes, selected: { kind: "equipment", key: "e9" } });
    expect(equipmentRows.map((row) => row.label)).toContain("Truck 9");
  });

  it("hides a retired class unless it is the current choice", () => {
    const withRetired = [...classes, { classKey: "old", label: "Old Mower", retired: true }];
    const hidden = splitColumns({ query: "", equipment: [], classes: withRetired, selected: null });
    expect(hidden.classRows.map((row) => row.label)).not.toContain("Old Mower");
    const kept = splitColumns({ query: "", equipment: [], classes: withRetired, selected: { kind: "class", key: "old" } });
    expect(kept.classRows.map((row) => row.label)).toContain("Old Mower");
  });

  it("finds nested equipment by its path, and lists it after what carries it", () => {
    const nested = [item("e8", "truck", 8), item("e3", "toro", 3), item("r8", "bed", 8, false, "Truck 8")];
    const rows = (query: string) => splitColumns({ query, equipment: nested, classes, selected: null }).equipmentRows.map((row) => row.label);
    expect(rows("")).toEqual(["Toro 3", "Truck 8", "Truck 8 > Truck Bed 8"]);
    expect(rows("Truck 8 > Truck B")).toEqual(["Truck 8 > Truck Bed 8"]);
    expect(rows("bed truck")).toEqual(["Truck 8 > Truck Bed 8"]);
    expect(rows("Truck 8")).toEqual(["Truck 8", "Truck 8 > Truck Bed 8"]);
  });

  it("filters both columns by the typed text", () => {
    const { equipmentRows, classRows } = splitColumns({ query: "truck", equipment, classes, selected: null });
    expect(equipmentRows).toHaveLength(2);
    expect(classRows.map((row) => row.label)).toEqual(["Truck", "Truck Bed"]);
  });
});

describe("targetPrefill and isSameTarget", () => {
  const equipment = [item("t1", "toro", 1), item("t2", "toro", 2), item("e8", "truck", 8), item("old", "truck", 3, true)];

  it("types the chosen equipment's label and highlights its row in the Equipment column", () => {
    expect(targetPrefill({ value: { kind: "equipment", key: "t2" }, equipment, classes })).toEqual({
      query: "Toro 2",
      column: "equipment",
      index: 0,
    });
  });

  it("keeps a class on the Classes column even when equipment matches the same word", () => {
    // "Toro" also matches Toro 1 and Toro 2, so the column has to come from the choice, not the text.
    const prefill = targetPrefill({ value: { kind: "class", key: "toro" }, equipment, classes });
    expect(prefill).toEqual({ query: "Toro", column: "class", index: 0 });
    const { equipmentRows } = splitColumns({ query: "Toro", equipment, classes, selected: null });
    expect(equipmentRows.length).toBeGreaterThan(0);
  });

  it("finds a retired choice and highlights it", () => {
    expect(targetPrefill({ value: { kind: "equipment", key: "old" }, equipment, classes })).toMatchObject({
      query: "Truck 3",
      index: 0,
    });
  });

  it("is null when nothing is chosen or the choice is not loaded", () => {
    expect(targetPrefill({ value: null, equipment, classes })).toBeNull();
    expect(targetPrefill({ value: { kind: "equipment", key: "gone" }, equipment, classes })).toBeNull();
    expect(targetPrefill({ value: { kind: "class", key: "gone" }, equipment, classes })).toBeNull();
  });

  it("compares targets by kind and key", () => {
    expect(isSameTarget({ kind: "class", key: "a" }, { kind: "class", key: "a" })).toBe(true);
    expect(isSameTarget({ kind: "class", key: "a" }, { kind: "equipment", key: "a" })).toBe(false);
    expect(isSameTarget({ kind: "class", key: "a" }, { kind: "class", key: "b" })).toBe(false);
    expect(isSameTarget(null, null)).toBe(false);
  });
});

describe("parseEquipmentText", () => {
  it("reads an existing class and a number", () => {
    expect(parseEquipmentText("truck 9", classes)).toEqual({
      kind: "equipment",
      items: [{ classKey: "truck", newClassLabel: "", number: 9 }],
    });
  });

  it("proposes a new class when the name matches none", () => {
    expect(parseEquipmentText("Spray Rig 8", classes)).toEqual({
      kind: "equipment",
      items: [{ classKey: "", newClassLabel: "Spray Rig", number: 8 }],
    });
  });

  it("matches a multi-word class exactly, not by prefix", () => {
    const parsed = parseEquipmentText("Truck Bed 3", classes);
    expect(parsed).toEqual({ kind: "equipment", items: [{ classKey: "bed", newClassLabel: "", number: 3 }] });
  });

  it("nests a segment after > and gives it the same number", () => {
    expect(parseEquipmentText("Truck 8 > Spray Rig", classes)).toEqual({
      kind: "equipment",
      items: [
        { classKey: "truck", newClassLabel: "", number: 8 },
        { classKey: "", newClassLabel: "Spray Rig", number: 8 },
      ],
    });
  });

  it("gives a second number to the item it follows", () => {
    expect(parseEquipmentText("Truck 8 > Spray Rig 3", classes)).toEqual({
      kind: "equipment",
      items: [
        { classKey: "truck", newClassLabel: "", number: 8 },
        { classKey: "", newClassLabel: "Spray Rig", number: 3 },
      ],
    });
  });

  it("chains further unnumbered words by the same rule", () => {
    const parsed = parseEquipmentText("Truck 8 > Spray Rig 3 > Pump", classes);
    expect(parsed.kind === "equipment" && parsed.items.map((i) => i.number)).toEqual([8, 3, 3]);
  });

  it("reads only the last word as the number, so a class may hold one", () => {
    expect(parseEquipmentText("Toro 2000 4", classes)).toEqual({
      kind: "equipment",
      items: [{ classKey: "", newClassLabel: "Toro 2000", number: 4 }],
    });
  });

  it("reads nesting words without > as one class name", () => {
    expect(parseEquipmentText("Truck 8 Spray Rig", classes)).toEqual({
      kind: "class",
      className: "Truck 8 Spray Rig",
    });
  });

  it("reads text with no number as a class name", () => {
    expect(parseEquipmentText("Sprayer", classes)).toEqual({ kind: "class", className: "Sprayer" });
    expect(parseEquipmentText("", classes)).toEqual({ kind: "class", className: "" });
  });

  it("reads a lone number as equipment with a blank class", () => {
    expect(parseEquipmentText("8", classes)).toEqual({
      kind: "equipment",
      items: [{ classKey: "", newClassLabel: "", number: 8 }],
    });
  });

  it("keeps a word with letters and digits in the name", () => {
    const parsed = parseEquipmentText("Mower 12B", classes);
    expect(parsed).toEqual({ kind: "class", className: "Mower 12B" });
  });

  it("ignores extra spaces and case", () => {
    expect(parseEquipmentText("  TORO    4 ", classes)).toEqual({
      kind: "equipment",
      items: [{ classKey: "toro", newClassLabel: "", number: 4 }],
    });
  });
});

describe("findExistingEquipment and chainProblem", () => {
  const equipment = [item("e8", "truck", 8)];

  it("finds equipment by class and number", () => {
    expect(findExistingEquipment({ classKey: "truck", newClassLabel: "", number: 8 }, equipment)).toBe("e8");
    expect(findExistingEquipment({ classKey: "truck", newClassLabel: "", number: 9 }, equipment)).toBe("");
    expect(findExistingEquipment({ classKey: "", newClassLabel: "Truck", number: 8 }, equipment)).toBe("");
  });

  it("accepts a good chain", () => {
    expect(
      chainProblem([
        { classKey: "truck", newClassLabel: "", number: 8 },
        { classKey: "", newClassLabel: "Spray Rig", number: 8 },
      ]),
    ).toBeNull();
  });

  it("refuses a missing class, a bad number, an empty chain and a repeated row", () => {
    expect(chainProblem([])).not.toBeNull();
    expect(chainProblem([{ classKey: "", newClassLabel: " ", number: 8 }])).not.toBeNull();
    expect(chainProblem([{ classKey: "truck", newClassLabel: "", number: 0 }])).not.toBeNull();
    expect(chainProblem([{ classKey: "truck", newClassLabel: "", number: 1.5 }])).not.toBeNull();
    expect(
      chainProblem([
        { classKey: "", newClassLabel: "Rig", number: 8 },
        { classKey: "", newClassLabel: "rig", number: 8 },
      ]),
    ).not.toBeNull();
  });
});

describe("duplicate guards", () => {
  it("refuses equipment that exists, retired or not, in the same class", () => {
    expect(canCreateEquipment({ classKey: "truck", equipmentId: 9 }, [item("e9", "truck", 9, true)])).toBe(false);
    expect(canCreateEquipment({ classKey: "truck", equipmentId: 9 }, [item("t9", "toro", 9)])).toBe(true);
    expect(canCreateEquipment({ classKey: "truck", equipmentId: 0 }, [])).toBe(false);
  });

  it("refuses an empty class label or one that exists", () => {
    expect(canCreateClass("  ", classes)).toBe(false);
    expect(canCreateClass("TRUCK", classes)).toBe(false);
    expect(canCreateClass("Mower", classes)).toBe(true);
  });

  it("refuses a part name that exists under the same parent in the same class", () => {
    const parts = [
      { classKey: "truck", name: "Hose reel" },
      { classKey: "truck", name: "Swivel", parentPartKey: "reel" },
    ];
    expect(canCreatePart({ classKey: "truck", name: "hose REEL" }, parts)).toBe(false);
    expect(canCreatePart({ classKey: "truck", name: "Swivel" }, parts)).toBe(true);
    expect(canCreatePart({ classKey: "truck", name: "Swivel", parentPartKey: "reel" }, parts)).toBe(false);
    expect(canCreatePart({ classKey: "toro", name: "Hose reel" }, parts)).toBe(true);
  });
});

describe("part paths", () => {
  const parts = [
    { partKey: "wheels", classKey: "truck", name: "Wheels" },
    { partKey: "backLeft", classKey: "truck", name: "Back Left", parentPartKey: "wheels" },
    { partKey: "otherWheels", classKey: "toro", name: "Wheels" },
  ];

  it("splits on > and drops empty names and spaces", () => {
    expect(parsePartPath("Wheels>Back Left > Tire")).toEqual(["Wheels", "Back Left", "Tire"]);
    expect(parsePartPath(" Wheels > > Tire ")).toEqual(["Wheels", "Tire"]);
    expect(parsePartPath("Axle")).toEqual(["Axle"]);
    expect(parsePartPath("  ")).toEqual([]);
  });

  it("finds a whole existing path, ignoring case", () => {
    expect(resolvePartPath({ names: ["wheels", "back left"], classKey: "truck", parts })).toEqual({
      parentKey: "backLeft",
      toCreate: [],
    });
  });

  it("creates only what is missing, below the deepest existing part", () => {
    expect(resolvePartPath({ names: ["Wheels", "Back Left", "Tire"], classKey: "truck", parts })).toEqual({
      parentKey: "backLeft",
      toCreate: ["Tire"],
    });
    expect(resolvePartPath({ names: ["Wheels", "Front Right", "Tire"], classKey: "truck", parts })).toEqual({
      parentKey: "wheels",
      toCreate: ["Front Right", "Tire"],
    });
  });

  it("starts at the top when the first name is new, and ignores other classes", () => {
    expect(resolvePartPath({ names: ["Axle"], classKey: "truck", parts })).toEqual({
      parentKey: undefined,
      toCreate: ["Axle"],
    });
    expect(resolvePartPath({ names: ["Wheels"], classKey: "bed", parts }).toCreate).toEqual(["Wheels"]);
  });

  it("says when typed text needs parts created", () => {
    expect(partPathNeedsCreate("Wheels > Back Left > Tire", "truck", parts)).toBe(true);
    expect(partPathNeedsCreate("Wheels > Back Left", "truck", parts)).toBe(false);
    expect(partPathNeedsCreate("Axle", "truck", parts)).toBe(true);
    expect(partPathNeedsCreate("  ", "truck", parts)).toBe(false);
  });
});

describe("nextNumberText", () => {
  it("adds one to a whole number and is blank otherwise", () => {
    expect(nextNumberText("8")).toBe("9");
    expect(nextNumberText(" 12 ")).toBe("13");
    expect(nextNumberText("")).toBe("");
    expect(nextNumberText("8A")).toBe("");
  });
});

describe("partRowsProblem", () => {
  const parts = [
    { partKey: "reel", classKey: "truck", name: "Hose reel" },
    { partKey: "swivel", classKey: "truck", name: "Swivel", parentPartKey: "reel" },
  ];
  const row = (id: string, name: string, nested = false, inKey?: string) => ({ id, name, nested, inKey });
  const check = (rows: ReturnType<typeof row>[], topPartKey = "") =>
    partRowsProblem({ rows, classKey: "truck", topPartKey, parts });

  it("accepts siblings and nested rows with new names", () => {
    expect(check([row("a", "Tire"), row("b", "Wheel")])).toBeNull();
    expect(check([row("a", "Tire"), row("b", "Valve", true)])).toBeNull();
    expect(check([row("a", "Gasket")], "reel")).toBeNull();
  });

  it("refuses an empty name, a > and a name that already exists in that place", () => {
    expect(check([row("a", " ")])).not.toBeNull();
    expect(check([row("a", "A > B")])).not.toBeNull();
    expect(check([row("a", "hose reel")])).not.toBeNull();
    expect(check([row("a", "Swivel")], "reel")).not.toBeNull();
  });

  it("refuses two rows with the same parent and name, but not under different parents", () => {
    expect(check([row("a", "Tire"), row("b", "tire")])).not.toBeNull();
    expect(check([row("a", "Tire"), row("b", "Valve", true), row("c", "Valve")])).toBeNull();
    expect(check([row("a", "Tire"), row("b", "Tire", true)])).toBeNull();
  });

  it("uses an existing part a row was told to go in", () => {
    expect(check([row("a", "Swivel", false, "reel")])).not.toBeNull();
    expect(check([row("a", "Gasket", false, "reel")])).toBeNull();
  });
});

describe("creationText", () => {
  it("reads > as a space while easyAddEntities is off, and leaves the text alone when on", () => {
    expect(creationText("  Truck 8 > Spray Rig ")).toBe(easyAddEntities ? "  Truck 8 > Spray Rig " : "Truck 8 Spray Rig");
    expect(creationText("Pump>Diaphragm")).toBe(easyAddEntities ? "Pump>Diaphragm" : "Pump Diaphragm");
  });
});
