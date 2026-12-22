import { describe, expect, it } from "vitest";
import { buildSampleData, sampleUuid } from "@/__tests__/equipment/inbox/historyFixture";
import { buildEquipmentGraph } from "@/app/equipment/graph/_lib/buildEquipmentGraph";
import type { Equipment, Part } from "@/app/equipment/graph/graphTypes";
import {
  availableLenses,
  costText,
  hasNestedChoice,
  monthLabel,
  reportByEquipment,
  reportByPart,
  reportByVendor,
  reportByWorkType,
  reportOverTime,
  reportRawLines,
  reportRepeats,
  scopedHistory,
  statsOf,
  windowStart,
  type ReportData,
  type ReportScope,
  type ReportWindow,
} from "@/app/maintenance/inbox/_lib/historyReports";

const TODAY = "2026-12-18";
const sample = buildSampleData(TODAY);
const graph = buildEquipmentGraph({
  classDocs: sample.classes,
  partDocs: sample.parts,
  equipmentDocs: sample.equipment,
  requestDocs: sample.requests,
  issueDocs: sample.issues,
});
const data: ReportData = { equipment: graph.equipment, work: graph.work, issues: graph.issues };

function unit(label: string): Equipment {
  const found = graph.equipment.find((item) => item.x.label === label);
  if (!found) throw new Error(`No sample equipment ${label}`);
  return found;
}
function part(className: string, name: string): Part {
  const found = graph.parts.find((item) => item.class.label === className && item.name === name);
  if (!found) throw new Error(`No sample part ${className} ${name}`);
  return found;
}
function classScope(label: string): ReportScope {
  const found = sample.classes.find((item) => item.label === label);
  if (!found) throw new Error(`No sample class ${label}`);
  return { kind: "class", classKey: found.classKey, label };
}
function history(scope: ReportScope, { nested = true, window = "all" as ReportWindow } = {}) {
  return scopedHistory({ scope, data, nested, start: windowStart(window, TODAY) });
}

describe("windowStart", () => {
  it("counts back from today, and is open for all time", () => {
    expect(windowStart("30d", TODAY)).toBe("2026-11-18");
    expect(windowStart("6m", TODAY)).toBe("2026-06-18");
    expect(windowStart("year", TODAY)).toBe("2026-01-01");
    expect(windowStart("all", TODAY)).toBeNull();
  });
});

describe("scopedHistory", () => {
  it("an equipment alone leaves its onboard equipment's work out, and nested brings it in", () => {
    const truck8 = { kind: "equipment", equipment: unit("Truck 8") } as const;
    const alone = history(truck8, { nested: false });
    const together = history(truck8, { nested: true });
    expect(alone.work.every((line) => line.equipment === unit("Truck 8"))).toBe(true);
    expect(together.work.length).toBeGreaterThan(alone.work.length);
    expect(together.work.some((line) => line.equipment === unit("Spray Rig 3"))).toBe(true);
  });

  it("counts an issue about the truck for the truck even when its line is on the rig", () => {
    const truck8 = { kind: "equipment", equipment: unit("Truck 8") } as const;
    const alone = history(truck8, { nested: false });
    const crossed = alone.issues.find((issue) => issue.issueComment.includes("swapped the regulator"));
    expect(crossed).toBeDefined();
    expect(alone.work.some((line) => line.part.name === "Pressure Regulator")).toBe(false);
  });

  it("a part scope spans every unit, and sub-parts only when asked", () => {
    const reel = { kind: "part", part: part("Spray Rig", "Hose Reel") } as const;
    expect(history(reel, { nested: false }).work.every((line) => line.part.name === "Hose Reel")).toBe(true);
    expect(history(reel, { nested: true }).work.some((line) => line.part.name === "Swivel")).toBe(true);
  });

  it("a class takes in work on its class-only equipment", () => {
    const spreaders = history(classScope("Push Spreader"));
    expect(spreaders.work.length).toBe(2);
    expect(spreaders.work.every((line) => line.equipment === null)).toBe(true);
    expect(spreaders.issues.length).toBe(2);
  });

  it("narrows to the window", () => {
    const swivel = { kind: "part", part: part("Spray Rig", "Swivel") } as const;
    const all = statsOf(history(swivel, { window: "all" }));
    const sixMonths = statsOf(history(swivel, { window: "6m" }));
    // Rig 3 six times, Rigs 1 and 4 once each; in the last six months Rig 3 three times and Rig 4 once.
    expect(all.replaced).toBe(8);
    expect(sixMonths.replaced).toBe(4);
  });
});

describe("statsOf: cost", () => {
  it("adds prices and counts how many priced lines the work types expect", () => {
    const stats = statsOf(history({ kind: "part", part: part("Spray Rig", "Swivel") }));
    expect(stats.cost).toBeCloseTo(8 * 22.5);
    expect(stats.costLines).toBe(8);
    expect(stats.pricedLines).toBe(8);
  });

  it("does not expect a price on fixed or serviced work", () => {
    const stats = statsOf(history({ kind: "part", part: part("Toro", "Blades") }));
    expect(stats.lines).toBe(1);
    expect(stats.costLines).toBe(0);
  });

  it("says when some priced work has no price", () => {
    expect(costText({ issues: 0, lines: 4, replaced: 4, cost: 90, costLines: 4, pricedLines: 3 })).toEqual({
      total: "$90.00",
      missing: "3 of 4 priced",
    });
    expect(costText({ issues: 1, lines: 1, replaced: 0, cost: 0, costLines: 0, pricedLines: 0 })).toEqual({
      total: "",
      missing: "",
    });
  });
});

describe("reportOverTime", () => {
  const scope: ReportScope = classScope("Spray Rig");

  it("lists months newest first, including quiet ones, up to this month", () => {
    const { rows } = reportOverTime({ history: history(scope), start: null, today: TODAY });
    expect(rows[0].key).toBe("2026-12");
    const keys = rows.map((row) => row.key);
    expect(keys).toEqual([...keys].sort().reverse());
    expect(new Set(keys).size).toBe(keys.length);
    expect(rows.some((row) => row.stats.lines === 0 && row.stats.issues === 0)).toBe(true);
    expect(keys.length).toBeGreaterThan(12);
  });

  it("sums to the totals", () => {
    const { rows, totals } = reportOverTime({ history: history(scope), start: null, today: TODAY });
    expect(rows.reduce((sum, row) => sum + row.stats.lines, 0)).toBe(totals.lines);
    expect(rows.reduce((sum, row) => sum + row.stats.issues, 0)).toBe(totals.issues);
  });

  it("starts at the window, not at the first work", () => {
    const start = windowStart("6m", TODAY);
    const { rows } = reportOverTime({ history: history(scope, { window: "6m" }), start, today: TODAY });
    expect(rows[rows.length - 1].key).toBe("2026-06");
    expect(rows).toHaveLength(7);
  });

  it("is empty when there is nothing to show", () => {
    const nothing = { work: [], issues: [] };
    expect(reportOverTime({ history: nothing, start: null, today: TODAY }).rows).toEqual([]);
  });

  it("labels months", () => {
    expect(monthLabel("2026-03")).toBe("Mar 2026");
  });
});

describe("reportByEquipment", () => {
  it("a class lists its busiest unit first: Rig 3, the problem unit", () => {
    const scope = classScope("Spray Rig");
    const { rows } = reportByEquipment({ scope, history: history(scope), data, nested: true });
    expect(rows[0].label).toBe("Spray Rig 3");
    // Six swivels, the hose, the tank lid gasket and the pressure regulator.
    expect(rows[0].stats.replaced).toBe(9);
    expect(rows[0].target).toEqual({ kind: "equipment", key: unit("Spray Rig 3").equipmentKey });
  });

  it("a class shows a unit nobody touched as zeros", () => {
    const scope = classScope("Truck");
    const { rows } = reportByEquipment({ scope, history: history(scope), data, nested: false });
    const truck6 = rows.find((row) => row.label === "Truck 6");
    expect(truck6?.stats.lines).toBe(0);
  });

  it("hides a retired unit with no activity in the window", () => {
    const scope = classScope("Truck");
    const { rows } = reportByEquipment({ scope, history: history(scope, { window: "30d" }), data, nested: false });
    expect(rows.some((row) => row.label.includes("Truck 3"))).toBe(false);
    const allTime = reportByEquipment({ scope, history: history(scope), data, nested: false });
    expect(allTime.rows.some((row) => row.label === "Truck 3 (retired)")).toBe(true);
  });

  it("a class with onboard equipment counts a rig's work toward its truck", () => {
    const scope = classScope("Truck");
    const alone = reportByEquipment({ scope, history: history(scope, { nested: false }), data, nested: false });
    const together = reportByEquipment({ scope, history: history(scope, { nested: true }), data, nested: true });
    const truck8Alone = alone.rows.find((row) => row.label === "Truck 8");
    const truck8Together = together.rows.find((row) => row.label === "Truck 8");
    const rig3Lines = unit("Spray Rig 3").work.length;
    expect(truck8Together?.stats.lines).toBe((truck8Alone?.stats.lines ?? 0) + rig3Lines);
    expect(together.rows.some((row) => row.label.startsWith("Spray Rig"))).toBe(false);
  });

  it("an equipment splits its total across itself and what it carries", () => {
    const scope: ReportScope = { kind: "equipment", equipment: unit("Truck 8") };
    const { rows, totals } = reportByEquipment({ scope, history: history(scope), data, nested: true });
    expect(rows.map((row) => row.label).sort()).toEqual(["Spray Rig 3", "Truck 8 (itself)"]);
    expect(rows.reduce((sum, row) => sum + row.stats.lines, 0)).toBe(totals.lines);
  });

  it("a part lists the units it was used on, and work with no record on its own row", () => {
    const swivelScope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };
    const swivel = reportByEquipment({ scope: swivelScope, history: history(swivelScope), data, nested: true });
    expect(swivel.rows.map((row) => row.label)).toEqual(["Spray Rig 3", "Spray Rig 1", "Spray Rig 4"]);

    const wheelScope: ReportScope = { kind: "part", part: part("Push Spreader", "Wheel") };
    const wheel = reportByEquipment({ scope: wheelScope, history: history(wheelScope), data, nested: true });
    expect(wheel.rows).toHaveLength(1);
    expect(wheel.rows[0]).toMatchObject({ label: "No equipment record", target: null });
  });
});

describe("reportByPart", () => {
  it("rolls a part's row up over its sub-parts, indented beneath it", () => {
    const scope = classScope("Spray Rig");
    const { rows } = reportByPart({ scope, history: history(scope) });
    const reel = rows.find((row) => row.label === "Hose Reel");
    const swivelRow = rows.find((row) => row.label === "Swivel");
    const hoseRow = rows.find((row) => row.label === "Hose");
    expect(reel?.depth).toBe(0);
    expect(swivelRow?.depth).toBe(1);
    expect(reel?.stats.lines).toBe((swivelRow?.stats.lines ?? 0) + (hoseRow?.stats.lines ?? 0));
    expect(rows.indexOf(swivelRow!)).toBeGreaterThan(rows.indexOf(reel!));
    // Busiest sub-part first.
    expect(rows.indexOf(swivelRow!)).toBeLessThan(rows.indexOf(hoseRow!));
  });

  it("starts at the part for a part scope, without climbing above it", () => {
    const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Hose Reel") };
    const { rows } = reportByPart({ scope, history: history(scope) });
    expect(rows[0]).toMatchObject({ label: "Hose Reel", depth: 0 });
    expect(rows.some((row) => row.depth === 0 && row.label !== "Hose Reel")).toBe(false);
  });

  it("starts at the sub-part when that is the scope", () => {
    const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };
    const { rows } = reportByPart({ scope, history: history(scope) });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "Swivel", depth: 0 });
  });

  it("names the class on top rows when parts of several classes show together", () => {
    const scope = classScope("Truck");
    const { rows } = reportByPart({ scope, history: history(scope, { nested: true }) });
    const labels = rows.filter((row) => row.depth === 0).map((row) => row.label);
    expect(labels.some((label) => label.startsWith("Spray Rig: "))).toBe(true);
    expect(labels.some((label) => label.startsWith("Truck: "))).toBe(true);
  });

  it("gives issues with no part line in view a row of their own", () => {
    const scope = classScope("Truck");
    const { rows } = reportByPart({ scope, history: history(scope) });
    expect(rows[rows.length - 1]).toMatchObject({ label: "No part recorded", target: null });
  });

  it("counts an issue once on a part that rolls up lines from two of its sub-parts", () => {
    const rigClass = sample.classes.find((item) => item.label === "Spray Rig")!;
    const rig3 = sample.equipment.find((item) => item.classKey === rigClass.classKey && item.equipmentId === 3)!;
    const partDoc = (name: string) => sample.parts.find((item) => item.classKey === rigClass.classKey && item.name === name)!;
    const withBoth = {
      issueId: sampleUuid("both-lines"),
      requestId: sample.requests[0].requestId,
      equipmentKey: rig3.equipmentKey,
      issueComment: "Swivel and hose together",
      partWork: [
        { partKey: partDoc("Swivel").partKey, equipmentKey: rig3.equipmentKey, workType: "fixed" as const, performedOn: "2026-12-10" },
        { partKey: partDoc("Hose").partKey, equipmentKey: rig3.equipmentKey, workType: "fixed" as const, performedOn: "2026-12-10" },
      ],
      createdAt: "2026-12-10T15:00:00.000Z",
      updatedAt: "2026-12-10T15:00:00.000Z",
    };
    const build = (issueDocs: typeof sample.issues) => {
      const built = buildEquipmentGraph({
        classDocs: sample.classes,
        partDocs: sample.parts,
        equipmentDocs: sample.equipment,
        requestDocs: sample.requests,
        issueDocs,
      });
      const reelPart = built.parts.find((item) => item.name === "Hose Reel" && item.classKey === rigClass.classKey)!;
      const reelData: ReportData = { equipment: built.equipment, work: built.work, issues: built.issues };
      const reelScope: ReportScope = { kind: "part", part: reelPart };
      const scoped = scopedHistory({ scope: reelScope, data: reelData, nested: true, start: null });
      return reportByPart({ scope: reelScope, history: scoped }).rows.find((row) => row.label === "Hose Reel")!;
    };
    const before = build(sample.issues).stats.issues;
    const after = build([...sample.issues, withBoth]).stats.issues;
    expect(after).toBe(before + 1);
  });

  it("counts an unfinished line toward the part\"s issues but not as work or cost", () => {
    const scope: ReportScope = { kind: "part", part: part("Aerator", "Wheel Bearings") };
    const { rows, totals } = reportByPart({ scope, history: history(scope) });
    expect(rows[0]).toMatchObject({ label: "Wheel Bearings" });
    expect(rows[0].stats).toMatchObject({ issues: 1, lines: 0, replaced: 0, cost: 0 });
    expect(totals).toMatchObject({ issues: 1, lines: 0 });
  });
});

describe("reportByWorkType", () => {
  it("has one row per kind of work, with the issues counted once", () => {
    const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };
    const { rows, totals } = reportByWorkType({ history: history(scope) });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "Replaced" });
    expect(rows[0].stats).toMatchObject({ issues: 8, lines: 8, replaced: 8, cost: 8 * 22.5 });
    expect(totals).toMatchObject({ issues: 8, lines: 8 });
  });

  it("lists the types in the form's order and sums to the totals", () => {
    const scope = classScope("Spray Rig");
    const { rows, totals } = reportByWorkType({ history: history(scope) });
    const order = ["Fixed", "Serviced", "Replaced", "Vendor Repair"];
    const labels = rows.map((row) => row.label);
    expect(labels).toEqual(order.filter((label) => labels.includes(label)));
    expect(rows.reduce((sum, row) => sum + row.stats.lines, 0)).toBe(totals.lines);
  });

  it("leaves out a line with no work type yet", () => {
    const scope: ReportScope = { kind: "part", part: part("Aerator", "Wheel Bearings") };
    expect(reportByWorkType({ history: history(scope) })).toEqual({ rows: [], totals: expect.objectContaining({ lines: 0 }) });
  });
});

describe("reportByVendor", () => {
  it("adds up what each vendor was paid", () => {
    const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };
    const { rows, totals } = reportByVendor({ history: history(scope) });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: "SiteOne", target: null });
    expect(rows[0].stats).toMatchObject({ issues: 8, lines: 8, cost: 8 * 22.5 });
    expect(totals).toMatchObject({ lines: 8, cost: 8 * 22.5 });
  });

  it("puts the biggest spend first, and the totals cover only lines with a vendor", () => {
    const scope = classScope("Aerator");
    const { rows, totals } = reportByVendor({ history: history(scope) });
    expect(rows.map((row) => row.label)).toContain("Hydraulics Plus");
    const costs = rows.map((row) => row.stats.cost);
    expect(costs).toEqual([...costs].sort((a, b) => b - a));
    expect(totals.lines).toBe(rows.reduce((sum, row) => sum + row.stats.lines, 0));
    expect(totals.lines).toBeLessThanOrEqual(statsOf(history(scope)).lines);
  });

  it("is empty when no line has a vendor", () => {
    const scope: ReportScope = { kind: "part", part: part("Toro", "Blades") };
    expect(reportByVendor({ history: history(scope) }).rows).toEqual([]);
  });
});

describe("reportRepeats", () => {
  const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };

  it("gives the days between a unit's repeats of the same part: Rig 3's swivel", () => {
    const { rows } = reportRepeats({ history: history(scope), today: TODAY });
    const rig3 = rows.find((row) => row.label === "Spray Rig 3: Hose Reel > Swivel");
    // Replaced 338, 268, 208, 138, 73 and 19 days ago: gaps of 70, 60, 70, 65 and 54.
    expect(rig3).toMatchObject({ lines: 6, shortest: 54, longest: 70, sinceLast: 19, target: { kind: "equipment" } });
    expect(rig3?.average).toBeCloseTo(63.8);
  });

  it("shows no row for a unit that has only had the part once", () => {
    const { rows } = reportRepeats({ history: history(scope), today: TODAY });
    expect(rows.map((row) => row.label)).toEqual(["Spray Rig 3: Hose Reel > Swivel"]);
  });

  it("pools every gap for the class-wide figure", () => {
    const { totals } = reportRepeats({ history: history(classScope("Spray Rig")), today: TODAY });
    expect(totals).not.toBeNull();
    expect(totals!.shortest).toBeLessThanOrEqual(54);
    expect(totals!.longest).toBeGreaterThanOrEqual(70);
  });

  it("does not count servicing as a repeat", () => {
    const base = history(scope);
    const serviced = base.work.map((line) => ({ ...line, workType: "serviced" as const }));
    expect(reportRepeats({ history: { ...base, work: serviced }, today: TODAY })).toEqual({ rows: [], totals: null });
  });

  it("is empty, with no totals, when nothing repeated", () => {
    const once: ReportScope = { kind: "part", part: part("Toro", "Blades") };
    expect(reportRepeats({ history: history(once), today: TODAY })).toEqual({ rows: [], totals: null });
  });
});

describe("reportRawLines", () => {
  it("lists work newest first with where to go", () => {
    const scope: ReportScope = { kind: "part", part: part("Spray Rig", "Swivel") };
    const lines = reportRawLines({ history: history(scope) });
    expect(lines).toHaveLength(8);
    const days = lines.map((line) => line.day);
    expect(days).toEqual([...days].sort().reverse());
    expect(lines[0]).toMatchObject({ work: "Replaced", price: 22.5, part: "Hose Reel > Swivel", subject: "Spray Rig 3" });
    expect(new Set(lines.map((line) => line.key)).size).toBe(lines.length);
  });

  it("leaves out unfinished lines, and shows the part notes and the issue notes", () => {
    const scope: ReportScope = { kind: "equipment", equipment: unit("Aerator 1") };
    const lines = reportRawLines({ history: history(scope) });
    expect(lines.some((line) => line.part.includes("Wheel Bearings"))).toBe(false);
    const tines = lines.find((line) => line.part === "Tines")!;
    expect(tines.comment).toBe("Tines worn short.");
    const swivel = reportRawLines({ history: history({ kind: "part", part: part("Spray Rig", "Swivel") }) })[0];
    expect(swivel.partNotes).toBe("Thinking about trying a Hannay swivel.");
  });

  it("leads to the part when a line names no equipment", () => {
    const scope = classScope("Push Spreader");
    const [line] = reportRawLines({ history: history(scope) });
    expect(line.subject).toBe("Push Spreader (no record)");
    expect(line.target?.kind).toBe("part");
  });
});

describe("availableLenses and hasNestedChoice", () => {
  it("offers by-equipment for an equipment only when it carries something", () => {
    expect(availableLenses({ kind: "equipment", equipment: unit("Truck 8") }, data)).toContain("byEquipment");
    expect(availableLenses({ kind: "equipment", equipment: unit("Truck 6") }, data)).not.toContain("byEquipment");
  });

  it("offers by-part for a part only when it has sub-parts", () => {
    expect(availableLenses({ kind: "part", part: part("Spray Rig", "Hose Reel") }, data)).toContain("byPart");
    expect(availableLenses({ kind: "part", part: part("Spray Rig", "Swivel") }, data)).not.toContain("byPart");
  });

  it("offers every lens for a class", () => {
    expect(availableLenses(classScope("Truck"), data)).toEqual([
      "overTime",
      "byEquipment",
      "byPart",
      "byWorkType",
      "byVendor",
      "repeats",
      "rawLines",
    ]);
  });

  it("offers days between repeats for a class and a part, not for an equipment", () => {
    expect(availableLenses({ kind: "part", part: part("Spray Rig", "Swivel") }, data)).toContain("repeats");
    expect(availableLenses({ kind: "equipment", equipment: unit("Truck 8") }, data)).not.toContain("repeats");
  });

  it("knows when there is something nested to include", () => {
    expect(hasNestedChoice(classScope("Truck"), data)).toBe(true);
    expect(hasNestedChoice(classScope("Push Spreader"), data)).toBe(false);
    expect(hasNestedChoice({ kind: "part", part: part("Spray Rig", "Swivel") }, data)).toBe(false);
  });
});
