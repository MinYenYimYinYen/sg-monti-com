import { describe, expect, it } from "vitest";
import { ancestorKeys, buildTreeRows, type TreeItem } from "@/app/maintenance/inbox/_lib/treeLogic";

const item = (key: string, label: string, extra: Partial<TreeItem> = {}): TreeItem => ({
  key,
  label,
  issues: 0,
  work: 0,
  ...extra,
});

const none = new Set<string>();
const keys = (rows: { key: string }[]) => rows.map((row) => row.key);

describe("ancestorKeys", () => {
  it("lists parents nearest first and stops on a loop", () => {
    const parents = new Map<string, string | undefined>([["c", "b"], ["b", "a"], ["a", undefined]]);
    expect(ancestorKeys("c", parents)).toEqual(["b", "a"]);
    const loop = new Map<string, string | undefined>([["a", "b"], ["b", "a"]]);
    expect(ancestorKeys("a", loop)).toEqual(["b"]);
  });
});

describe("buildTreeRows", () => {
  const truck8 = item("t8", "Truck 8");
  const rig = item("rig", "Spray Rig 8", { parentKey: "t8" });
  const tank = item("tank", "Tank 8", { parentKey: "rig" });
  const truck12 = item("t12", "Truck 12");
  const truck2 = item("t2", "Truck 2");
  const items = [truck12, rig, truck8, tank, truck2];

  it("starts with roots only, sorted by number, and says which have children", () => {
    const rows = buildTreeRows({ items, expanded: none, showRetired: true });
    expect(keys(rows)).toEqual(["t2", "t8", "t12"]);
    expect(rows.find((row) => row.key === "t8")).toMatchObject({ hasChildren: true, isExpanded: false, depth: 0 });
  });

  it("opens only what is expanded, with depth", () => {
    const rows = buildTreeRows({ items, expanded: new Set(["t8", "rig"]), showRetired: true });
    expect(rows.map((row) => [row.key, row.depth])).toEqual([["t2", 0], ["t8", 0], ["rig", 1], ["tank", 2], ["t12", 0]]);
  });

  it("rolls the nested counts into a parent and keeps its own", () => {
    const counted = [
      item("t8", "Truck 8", { issues: 1 }),
      item("rig", "Spray Rig 8", { parentKey: "t8", issues: 2, work: 3 }),
    ];
    const [row] = buildTreeRows({ items: counted, expanded: none, showRetired: true });
    expect(row.own).toEqual({ issues: 1, work: 0 });
    expect(row.rolled).toEqual({ issues: 3, work: 3 });
  });

  it("treats a parent that does not exist as no parent", () => {
    const rows = buildTreeRows({ items: [item("x", "Orphan", { parentKey: "gone" })], expanded: none, showRetired: true });
    expect(keys(rows)).toEqual(["x"]);
  });

  it("shows a loop already in storage instead of hanging or losing it", () => {
    const loop = [item("a", "A", { parentKey: "b" }), item("b", "B", { parentKey: "a" })];
    const rows = buildTreeRows({ items: loop, expanded: new Set(["a", "b"]), showRetired: true });
    expect(keys(rows).sort()).toEqual(["a", "b"]);
  });

  describe("retired", () => {
    const retiredTruck = item("old", "Truck 1", { retired: true });
    const withRetired = [retiredTruck, truck2];

    it("hides retired items unless asked, or selected", () => {
      expect(keys(buildTreeRows({ items: withRetired, expanded: none, showRetired: false }))).toEqual(["t2"]);
      expect(keys(buildTreeRows({ items: withRetired, expanded: none, showRetired: true }))).toEqual(["old", "t2"]);
      expect(keys(buildTreeRows({ items: withRetired, expanded: none, showRetired: false, selectedKey: "old" }))).toEqual(["old", "t2"]);
    });

    it("keeps a retired parent that an active item hangs under", () => {
      const parent = item("p", "Truck 9", { retired: true });
      const child = item("c", "Spray Rig 9", { parentKey: "p" });
      const rows = buildTreeRows({ items: [parent, child], expanded: new Set(["p"]), showRetired: false });
      expect(keys(rows)).toEqual(["p", "c"]);
      expect(rows[0].retired).toBe(true);
    });
  });

  describe("filter", () => {
    it("keeps matches with their ancestors and opens the ancestors", () => {
      const rows = buildTreeRows({ items, expanded: none, query: "tank", showRetired: true });
      expect(rows.map((row) => [row.key, row.isExpanded])).toEqual([["t8", true], ["rig", true], ["tank", false]]);
    });

    it("does not force a match's children open", () => {
      const rows = buildTreeRows({ items, expanded: none, query: "truck 8", showRetired: true });
      expect(keys(rows)).toEqual(["t8"]);
    });
  });

  describe("headers", () => {
    const parts = [
      item("swivel", "Swivel", { parentKey: "reel", headerKey: "class:truck", headerLabel: "Truck" }),
      item("reel", "Hose reel", { headerKey: "class:truck", headerLabel: "Truck" }),
      item("blade", "Blade", { headerKey: "class:toro", headerLabel: "Toro" }),
    ];

    it("groups roots under a header per class, collapsed until expanded", () => {
      const closed = buildTreeRows({ items: parts, expanded: none, showRetired: true });
      expect(closed.map((row) => [row.key, row.kind])).toEqual([["class:toro", "header"], ["class:truck", "header"]]);
      const open = buildTreeRows({ items: parts, expanded: new Set(["class:truck", "reel"]), showRetired: true });
      expect(open.map((row) => [row.key, row.depth])).toEqual([
        ["class:toro", 0],
        ["class:truck", 0],
        ["reel", 1],
        ["swivel", 2],
      ]);
    });

    it("opens headers while filtering", () => {
      const rows = buildTreeRows({ items: parts, expanded: none, query: "blade", showRetired: true });
      expect(keys(rows)).toEqual(["class:toro", "blade"]);
    });
  });
});
