import { describe, expect, it } from "vitest";
import { partMergeProblem } from "@/app/equipment/part/partMergeLogic";
import partReducer, { mergePart } from "@/app/equipment/part/partSlice";
import type { PartDoc } from "@/app/equipment/part/PartTypes";

const stamps = { createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" };

function part(partKey: string, name: string, extra: Partial<PartDoc> = {}): PartDoc {
  return { ...stamps, partKey, classKey: "rig", name, ...extra };
}

// Hose Reel > Swivel, Swivle (a typo, with a child Seal), Tank > Lid. Pump is in another class.
const parts: PartDoc[] = [
  part("reel", "Hose Reel"),
  part("swivel", "Swivel", { parentPartKey: "reel" }),
  part("swivle", "Swivle", { parentPartKey: "reel" }),
  part("seal", "Seal", { parentPartKey: "swivle" }),
  part("tank", "Tank"),
  part("lid", "Lid", { parentPartKey: "tank" }),
  part("pump", "Pump", { classKey: "toro" }),
];

describe("partMergeProblem", () => {
  it("allows merging a typo into the part to keep", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "swivel", parts })).toBeNull();
  });

  it("allows merging into a part elsewhere in the tree", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "tank", parts })).toBeNull();
  });

  it("refuses a part merged into itself", () => {
    expect(partMergeProblem({ fromKey: "swivel", intoKey: "swivel", parts })).toMatch(/itself/);
  });

  it("refuses a part that no longer exists", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "gone", parts })).toMatch(/no longer exists/);
  });

  it("refuses another class", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "pump", parts })).toMatch(/same class/);
  });

  it("refuses merging a part into one of its own sub-parts", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "seal", parts })).toMatch(/own sub-parts/);
    expect(partMergeProblem({ fromKey: "reel", intoKey: "seal", parts })).toMatch(/own sub-parts/);
  });

  it("allows merging a part into the part it sits in", () => {
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "reel", parts })).toBeNull();
  });

  it("is not tripped by the part that goes having the same name as a child of the part it joins", () => {
    // Merging Seal (under Swivle) into Swivle's parent Reel: Seal is not a name that stays under Reel.
    const tricky = [...parts, part("reelSeal", "Seal", { parentPartKey: "reel" })];
    expect(partMergeProblem({ fromKey: "seal", intoKey: "reelSeal", parts: tricky })).toBeNull();
  });

  it("refuses when a moving sub-part meets one of the same name, ignoring case and spaces at the ends", () => {
    const clash = [...parts, part("seal2", " seal ", { parentPartKey: "swivel" })];
    const reason = partMergeProblem({ fromKey: "swivle", intoKey: "swivel", parts: clash });
    expect(reason).toMatch(/Seal already exists under Swivel/);
    expect(reason).toMatch(/Merge those two parts first/);
  });

  it("names every clash", () => {
    const clash = [
      ...parts,
      part("gasket", "Gasket", { parentPartKey: "swivle" }),
      part("seal2", "Seal", { parentPartKey: "swivel" }),
      part("gasket2", "Gasket", { parentPartKey: "swivel" }),
    ];
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "swivel", parts: clash })).toMatch(
      /Seal, Gasket already exist under Swivel/,
    );
  });

  it("does not count the survivor's own retired children as free: a retired part still holds its name", () => {
    const clash = [...parts, part("seal2", "Seal", { parentPartKey: "swivel", retired: true })];
    expect(partMergeProblem({ fromKey: "swivle", intoKey: "swivel", parts: clash })).toMatch(/already exists/);
  });
});

describe("partSlice: merged parts", () => {
  it("drops the part that went and re-parents its sub-parts onto the survivor", () => {
    const state = partReducer({ docs: parts }, {
      type: mergePart.fulfilled.type,
      payload: { fromKey: "swivle", intoKey: "swivel", childPartKeys: ["seal"], issues: 2, workLines: 3 },
    });
    expect(state.docs.map((doc) => doc.partKey)).not.toContain("swivle");
    expect(state.docs.find((doc) => doc.partKey === "seal")?.parentPartKey).toBe("swivel");
    expect(state.docs.find((doc) => doc.partKey === "swivel")?.parentPartKey).toBe("reel");
    expect(state.docs).toHaveLength(parts.length - 1);
  });
});
