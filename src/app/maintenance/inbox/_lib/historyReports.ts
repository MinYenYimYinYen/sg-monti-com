import { format, parseISO, subMonths } from "date-fns";
import { PART_WORK_TYPES } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import { isWorkDone } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import type { Equipment, MaintenanceIssue, Part, PartWorkEntry } from "@/app/equipment/graph/graphTypes";
import { partPathLabel } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { dateRanges, dateStrings } from "@/lib/primatives/dates/dateStrings";

// History reports for the manage panel. Pure: the graph's work lines and issues go in, rows come out,
// so the dialog only has to draw them. The selected class, equipment or part is the scope; the lenses
// cut that scope by month, by equipment, by part, or list the raw lines (`05_EntityManagement.md`).

export type ReportWindow = "30d" | "6m" | "year" | "all";

export const REPORT_WINDOWS: { value: ReportWindow; label: string }[] = [
  { value: "30d", label: "30 days" },
  { value: "6m", label: "6 months" },
  { value: "year", label: "This year" },
  { value: "all", label: "All time" },
];

export type ReportLens = "overTime" | "byEquipment" | "byPart" | "byWorkType" | "byVendor" | "repeats" | "rawLines";

/** What a report is about: the selected row of the current tab. */
export type ReportScope =
  | { kind: "class"; classKey: string; label: string }
  | { kind: "equipment"; equipment: Equipment }
  | { kind: "part"; part: Part };

/** The slice of the graph the reports read. */
export type ReportData = {
  equipment: Equipment[];
  work: PartWorkEntry[];
  issues: MaintenanceIssue[];
};

/** Where a report row leads when clicked: it selects that record in the panel. */
export type ReportTarget = { kind: "class" | "equipment" | "part"; key: string };

export type Stats = {
  issues: number;
  lines: number;
  /** Lines that replaced a part: how many to keep on hand. */
  replaced: number;
  /** The sum of the prices on the lines. */
  cost: number;
  /** Lines whose work type takes a price (replaced, vendor repair). */
  costLines: number;
  /** Of those, the ones that have one, so a total is never silently low. */
  pricedLines: number;
};

export type StatRow = {
  key: string;
  label: string;
  /** Nesting depth, for the part tree. */
  depth: number;
  stats: Stats;
  target: ReportTarget | null;
};

export type StatReport = { rows: StatRow[]; totals: Stats };

export type RawLine = {
  key: string;
  day: string;
  subject: string;
  part: string;
  work: string;
  vendor: string;
  price: number | null;
  partNotes: string;
  comment: string;
  target: ReportTarget | null;
};

export function windowStart(window: ReportWindow, today: string): string | null {
  switch (window) {
    case "30d":
      return dateStrings.subDays(today, 30);
    case "6m":
      return format(subMonths(parseISO(today), 6), "yyyy-MM-dd");
    case "year":
      return `${today.slice(0, 4)}-01-01`;
    case "all":
      return null;
  }
}

/** The day an issue counts for: when the tech filed the note it came from. */
export function issueDay(issue: MaintenanceIssue): string {
  return (issue.request?.createdAt ?? issue.createdAt).slice(0, 10);
}

export function equipmentWithDescendants(root: Equipment): Equipment[] {
  const found: Equipment[] = [];
  const seen = new Set<string>();
  const visit = (item: Equipment) => {
    if (seen.has(item.equipmentKey)) return;
    seen.add(item.equipmentKey);
    found.push(item);
    item.equipments.forEach(visit);
  };
  visit(root);
  return found;
}

export function partWithDescendants(root: Part): Part[] {
  const found: Part[] = [];
  const seen = new Set<string>();
  const visit = (item: Part) => {
    if (seen.has(item.partKey)) return;
    seen.add(item.partKey);
    found.push(item);
    item.children.forEach(visit);
  };
  visit(root);
  return found;
}

function classUnits(classKey: string, data: ReportData): Equipment[] {
  return data.equipment.filter((item) => item.classKey === classKey);
}

/** True when the scope has something nested to include or leave out (onboard equipment, sub-parts). */
export function hasNestedChoice(scope: ReportScope, data: ReportData): boolean {
  switch (scope.kind) {
    case "class":
      return classUnits(scope.classKey, data).some((unit) => unit.equipments.length > 0);
    case "equipment":
      return scope.equipment.equipments.length > 0;
    case "part":
      return scope.part.children.length > 0;
  }
}

/** The lenses that say something for this scope, in the order they are offered. */
export function availableLenses(scope: ReportScope, data: ReportData): ReportLens[] {
  const nestedChoice = hasNestedChoice(scope, data);
  switch (scope.kind) {
    case "class":
      return ["overTime", "byEquipment", "byPart", "byWorkType", "byVendor", "repeats", "rawLines"];
    case "equipment":
      return [
        "overTime",
        ...(nestedChoice ? (["byEquipment"] as const) : []),
        "byPart",
        "byWorkType",
        "byVendor",
        "rawLines",
      ];
    case "part":
      return [
        "overTime",
        "byEquipment",
        ...(nestedChoice ? (["byPart"] as const) : []),
        "byWorkType",
        "byVendor",
        "repeats",
        "rawLines",
      ];
  }
}

export type ScopedHistory = { work: PartWorkEntry[]; issues: MaintenanceIssue[] };

/**
 * The work lines and issues inside the scope and the window. `nested` means the onboard equipment
 * of the scope's units (class and equipment scopes) or the sub-parts of the part.
 *
 * A class covers the equipment of that class and, with nothing on record for the unit, the class
 * itself (push spreaders). Work is counted against the equipment it names, so a truck's issue with a
 * line on its spray rig counts for the truck's issue but the rig's line, and "truck alone" leaves the
 * rig's line out.
 */
export function scopedHistory({
  scope,
  data,
  nested,
  start,
}: {
  scope: ReportScope;
  data: ReportData;
  nested: boolean;
  start: string | null;
}): ScopedHistory {
  let work: PartWorkEntry[];
  let issues: MaintenanceIssue[];

  if (scope.kind === "part") {
    const partKeys = new Set((nested ? partWithDescendants(scope.part) : [scope.part]).map((part) => part.partKey));
    work = data.work.filter((line) => partKeys.has(line.partKey));
    issues = data.issues.filter((issue) => issue.partWork.some((line) => partKeys.has(line.partKey)));
  } else {
    const bases = scope.kind === "class" ? classUnits(scope.classKey, data) : [scope.equipment];
    const unitKeys = new Set<string>();
    for (const base of bases) {
      for (const unit of nested ? equipmentWithDescendants(base) : [base]) unitKeys.add(unit.equipmentKey);
    }
    const classKey = scope.kind === "class" ? scope.classKey : null;
    work = data.work.filter((line) =>
      line.equipment ? unitKeys.has(line.equipment.equipmentKey) : classKey !== null && line.part.classKey === classKey,
    );
    issues = data.issues.filter((issue) =>
      issue.equipment ? unitKeys.has(issue.equipment.equipmentKey) : classKey !== null && issue.class?.classKey === classKey,
    );
  }

  if (start === null) return { work, issues };
  return {
    work: work.filter((line) => line.performedOn >= start),
    issues: issues.filter((issue) => issueDay(issue) >= start),
  };
}

export function emptyStats(): Stats {
  return { issues: 0, lines: 0, replaced: 0, cost: 0, costLines: 0, pricedLines: 0 };
}

/** Counts a line as work, cost and replacement. A line with no work type yet is not work, so it counts for nothing here. */
function addLine(stats: Stats, line: PartWorkEntry): void {
  if (!isWorkDone(line)) return;
  stats.lines += 1;
  if (line.workType === "replaced") stats.replaced += 1;
  if (PART_WORK_TYPES[line.workType].price !== "none") {
    stats.costLines += 1;
    if (line.price !== undefined) stats.pricedLines += 1;
  }
  if (line.price !== undefined) stats.cost += line.price;
}

export function addStats(a: Stats, b: Stats): Stats {
  return {
    issues: a.issues + b.issues,
    lines: a.lines + b.lines,
    replaced: a.replaced + b.replaced,
    cost: a.cost + b.cost,
    costLines: a.costLines + b.costLines,
    pricedLines: a.pricedLines + b.pricedLines,
  };
}

export function statsOf(history: ScopedHistory): Stats {
  const stats = emptyStats();
  stats.issues = history.issues.length;
  for (const line of history.work) addLine(stats, line);
  return stats;
}

function byBusiest(a: StatRow, b: StatRow): number {
  return b.stats.lines - a.stats.lines || b.stats.cost - a.stats.cost || b.stats.issues - a.stats.issues || a.label.localeCompare(b.label);
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function monthLabel(month: string): string {
  return `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

function nextMonth(month: string): string {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5, 7));
  return number === 12 ? `${year + 1}-01` : `${month.slice(0, 5)}${String(number + 1).padStart(2, "0")}`;
}

/** One row per month, newest first, with quiet months shown as zeros so gaps read as gaps. */
export function reportOverTime({
  history,
  start,
  today,
}: {
  history: ScopedHistory;
  start: string | null;
  today: string;
}): StatReport {
  const totals = statsOf(history);
  const days = [...history.work.filter(isWorkDone).map((line) => line.performedOn), ...history.issues.map(issueDay)].sort();
  const first = start ?? days[0];
  if (!first) return { rows: [], totals };

  const byMonth = new Map<string, Stats>();
  for (let month = first.slice(0, 7); month <= today.slice(0, 7); month = nextMonth(month)) byMonth.set(month, emptyStats());
  for (const line of history.work) {
    const stats = byMonth.get(line.performedOn.slice(0, 7));
    if (stats) addLine(stats, line);
  }
  for (const issue of history.issues) {
    const stats = byMonth.get(issueDay(issue).slice(0, 7));
    if (stats) stats.issues += 1;
  }

  const rows = [...byMonth.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([month, stats]) => ({ key: month, label: monthLabel(month), depth: 0, stats, target: null }));
  return { rows, totals };
}

const NO_RECORD_KEY = "none";

/**
 * One row per unit of equipment, busiest first. A class lists all of its units (so one nobody has
 * touched shows as zeros); with `nested` an onboard rig's work counts toward the unit carrying it.
 * An equipment lists itself and its onboard equipment so its total can be split. A part lists only
 * the units it was used on. Work with no equipment record gets one row of its own.
 */
export function reportByEquipment({
  scope,
  history,
  data,
  nested,
}: {
  scope: ReportScope;
  history: ScopedHistory;
  data: ReportData;
  nested: boolean;
}): StatReport {
  const rows = new Map<string, StatRow>();
  const rowFor = (key: string, label: string, target: ReportTarget | null) => {
    const existing = rows.get(key);
    if (existing) return existing;
    const created: StatRow = { key, label, depth: 0, stats: emptyStats(), target };
    rows.set(key, created);
    return created;
  };
  const unitRow = (unit: Equipment, suffix = "") =>
    rowFor(unit.equipmentKey, `${unit.x.label}${unit.retired ? " (retired)" : ""}${suffix}`, {
      kind: "equipment",
      key: unit.equipmentKey,
    });

  const classBases = scope.kind === "class" ? classUnits(scope.classKey, data) : [];
  const baseKeys = new Set(classBases.map((unit) => unit.equipmentKey));
  if (scope.kind === "class") for (const unit of classBases) unitRow(unit);
  if (scope.kind === "equipment") {
    for (const unit of nested ? equipmentWithDescendants(scope.equipment) : [scope.equipment]) {
      unitRow(unit, unit === scope.equipment && nested && scope.equipment.equipments.length > 0 ? " (itself)" : "");
    }
  }

  // The unit a line or issue counts toward. In a class with onboard equipment included, an onboard
  // rig counts toward the unit of the class carrying it.
  const attribute = (unit: Equipment | null): StatRow => {
    if (!unit) return rowFor(NO_RECORD_KEY, "No equipment record", null);
    if (scope.kind === "class" && nested) {
      const seen = new Set<string>();
      for (let node: Equipment | null = unit; node && !seen.has(node.equipmentKey); node = node.parent) {
        seen.add(node.equipmentKey);
        if (baseKeys.has(node.equipmentKey)) return unitRow(node);
      }
    }
    return unitRow(unit);
  };

  for (const line of history.work) addLine(attribute(line.equipment).stats, line);
  for (const issue of history.issues) attribute(issue.equipment).stats.issues += 1;

  // A retired unit nobody touched in the window is noise.
  const kept = [...rows.values()].filter((row) => {
    const unit = data.equipment.find((item) => item.equipmentKey === row.key);
    return !unit?.retired || row.stats.lines > 0 || row.stats.issues > 0;
  });
  return { rows: kept.sort(byBusiest), totals: statsOf(history) };
}

type PartNodeRow = { part: Part; own: Stats; issueIds: Set<string>; children: PartNodeRow[] };

/** A node's stats and issues rolled up over everything beneath it. Issues are a union: one issue with lines on a hose and its swivel counts once on the hose reel. */
function rolledUp(node: PartNodeRow): { stats: Stats; issueIds: Set<string> } {
  let stats = node.own;
  const issueIds = new Set(node.issueIds);
  for (const child of node.children) {
    const below = rolledUp(child);
    stats = addStats(stats, below.stats);
    below.issueIds.forEach((id) => issueIds.add(id));
  }
  return { stats: { ...stats, issues: issueIds.size }, issueIds };
}

/**
 * The part tree with each row rolled up over everything beneath it, so a hose reel's row includes
 * its swivel. Only parts with a line (and their ancestors) appear. In a part scope the tree starts at
 * that part. An issue counts on every part it has a line for, done or not, once on each row; issues
 * with no line in view get a last row of their own.
 */
export function reportByPart({ scope, history }: { scope: ReportScope; history: ScopedHistory }): StatReport {
  const rootKey = scope.kind === "part" ? scope.part.partKey : null;
  const nodes = new Map<string, PartNodeRow>();
  const roots: PartNodeRow[] = [];
  const nodeFor = (part: Part): PartNodeRow => {
    const existing = nodes.get(part.partKey);
    if (existing) return existing;
    const node: PartNodeRow = { part, own: emptyStats(), issueIds: new Set(), children: [] };
    nodes.set(part.partKey, node);
    if (part.partKey === rootKey || !part.parent) roots.push(node);
    else nodeFor(part.parent).children.push(node);
    return node;
  };

  const issueIdsInView = new Set(history.issues.map((issue) => issue.issueId));
  const issuesWithLines = new Set<string>();
  for (const line of history.work) {
    const node = nodeFor(line.part);
    addLine(node.own, line);
    if (issueIdsInView.has(line.issue.issueId)) {
      node.issueIds.add(line.issue.issueId);
      issuesWithLines.add(line.issue.issueId);
    }
  }
  const unnamed = history.issues.filter((issue) => !issuesWithLines.has(issue.issueId)).length;

  const showClass = new Set(roots.map((node) => node.part.classKey)).size > 1;
  const busiest = (a: { stats: Stats }, b: { stats: Stats }) =>
    b.stats.lines - a.stats.lines || b.stats.cost - a.stats.cost || b.stats.issues - a.stats.issues;
  const rows: StatRow[] = [];
  const emit = (node: PartNodeRow, depth: number) => {
    const { stats } = rolledUp(node);
    const name = depth === 0 && showClass ? `${node.part.class.label}: ${node.part.name}` : node.part.name;
    rows.push({ key: node.part.partKey, label: name, depth, stats, target: { kind: "part", key: node.part.partKey } });
    const ordered = node.children
      .map((child) => ({ child, stats: rolledUp(child).stats }))
      .sort((a, b) => busiest(a, b) || partPathLabel(a.child.part).localeCompare(partPathLabel(b.child.part)));
    for (const { child } of ordered) emit(child, depth + 1);
  };
  const orderedRoots = roots
    .map((node) => ({ node, stats: rolledUp(node).stats }))
    .sort((a, b) => busiest(a, b) || a.node.part.name.localeCompare(b.node.part.name));
  for (const { node } of orderedRoots) emit(node, 0);

  if (unnamed > 0) {
    rows.push({ key: "no-part", label: "No part recorded", depth: 0, stats: { ...emptyStats(), issues: unnamed }, target: null });
  }
  return { rows, totals: statsOf(history) };
}

/**
 * Finished lines grouped by a key, one row each. `keyOf` returns null for a line that belongs to no
 * group (no vendor), which is left out of the rows and the totals alike so they agree. An issue counts
 * once per row (and once in the totals) however many of its lines fall there.
 */
function reportByLineGroup({
  history,
  keyOf,
  compare,
}: {
  history: ScopedHistory;
  keyOf: (line: PartWorkEntry & { workType: NonNullable<PartWorkEntry["workType"]> }) => { key: string; label: string } | null;
  compare: (a: StatRow, b: StatRow) => number;
}): StatReport {
  const groups = new Map<string, { label: string; stats: Stats; issueIds: Set<string> }>();
  const totals = emptyStats();
  const totalIssueIds = new Set<string>();
  for (const line of history.work) {
    if (!isWorkDone(line)) continue;
    const group = keyOf(line);
    if (!group) continue;
    let entry = groups.get(group.key);
    if (!entry) {
      entry = { label: group.label, stats: emptyStats(), issueIds: new Set() };
      groups.set(group.key, entry);
    }
    addLine(entry.stats, line);
    addLine(totals, line);
    entry.issueIds.add(line.issue.issueId);
    totalIssueIds.add(line.issue.issueId);
  }
  totals.issues = totalIssueIds.size;
  const rows = [...groups.entries()]
    .map(([key, entry]) => ({
      key,
      label: entry.label,
      depth: 0,
      stats: { ...entry.stats, issues: entry.issueIds.size },
      target: null,
    }))
    .sort(compare);
  return { rows, totals };
}

const WORK_TYPE_ORDER = Object.keys(PART_WORK_TYPES);

/** One row per kind of work done, in the order the form offers them. */
export function reportByWorkType({ history }: { history: ScopedHistory }): StatReport {
  return reportByLineGroup({
    history,
    keyOf: (line) => ({ key: line.workType, label: PART_WORK_TYPES[line.workType].label }),
    compare: (a, b) => WORK_TYPE_ORDER.indexOf(a.key) - WORK_TYPE_ORDER.indexOf(b.key),
  });
}

/** One row per vendor, biggest spend first. Lines with no vendor are not in it. */
export function reportByVendor({ history }: { history: ScopedHistory }): StatReport {
  return reportByLineGroup({
    history,
    keyOf: (line) => {
      const vendor = line.vendor?.trim();
      return vendor ? { key: vendor.toLowerCase(), label: vendor } : null;
    },
    compare: (a, b) => b.stats.cost - a.stats.cost || b.stats.lines - a.stats.lines || a.label.localeCompare(b.label),
  });
}

export type RepeatStats = {
  /** How many lines made up the gaps (one more than the gaps). */
  lines: number;
  shortest: number;
  average: number;
  longest: number;
};

export type RepeatRow = RepeatStats & {
  key: string;
  label: string;
  /** Days from the last repeat to today. */
  sinceLast: number;
  target: ReportTarget | null;
};

export type RepeatReport = {
  rows: RepeatRow[];
  /** Every gap of every row pooled: the class-wide figure. Null when nothing repeated. */
  totals: RepeatStats | null;
};

function statsOfGaps(gaps: number[], lines: number): RepeatStats {
  return {
    lines,
    shortest: Math.min(...gaps),
    average: gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length,
    longest: Math.max(...gaps),
  };
}

/**
 * How long a part lasts: for each part on each unit (or on a class with no equipment record), the days
 * between its repeat work. Routine servicing is not a repeat, since it is meant to recur; fixes,
 * replacements and vendor repairs are. A part on a unit needs two lines to have a gap, so a first
 * time shows no row. Shortest average first, the part that fails soonest. The window only narrows
 * which lines are compared, so "all time" gives the truest gaps.
 */
export function reportRepeats({ history, today }: { history: ScopedHistory; today: string }): RepeatReport {
  const groups = new Map<string, { label: string; target: ReportTarget; days: string[] }>();
  for (const line of history.work) {
    if (!isWorkDone(line) || line.workType === "serviced") continue;
    const unit = line.equipment;
    const key = `${line.partKey}|${unit ? unit.equipmentKey : "none"}`;
    let group = groups.get(key);
    if (!group) {
      const subject = unit ? unit.x.label : `${line.part.class.label} (no record)`;
      group = {
        label: `${subject}: ${partPathLabel(line.part)}`,
        target: unit
          ? { kind: "equipment", key: unit.equipmentKey }
          : { kind: "part", key: line.part.partKey },
        days: [],
      };
      groups.set(key, group);
    }
    group.days.push(line.performedOn);
  }

  const rows: RepeatRow[] = [];
  const pooled: number[] = [];
  let pooledLines = 0;
  for (const [key, group] of groups) {
    if (group.days.length < 2) continue;
    const days = [...group.days].sort();
    const gaps = days.slice(1).map((day, index) => dateRanges.calendarDaysBetween(days[index], day));
    pooled.push(...gaps);
    pooledLines += days.length;
    rows.push({
      key,
      label: group.label,
      target: group.target,
      sinceLast: dateRanges.calendarDaysBetween(days[days.length - 1], today),
      ...statsOfGaps(gaps, days.length),
    });
  }
  rows.sort((a, b) => a.average - b.average || b.lines - a.lines || a.label.localeCompare(b.label));
  return { rows, totals: pooled.length > 0 ? statsOfGaps(pooled, pooledLines) : null };
}

/** Every finished work line, newest first. A row leads to its equipment, or to its part when it names none. */
export function reportRawLines({ history }: { history: ScopedHistory }): RawLine[] {
  return history.work
    .filter(isWorkDone)
    .sort((a, b) => b.performedOn.localeCompare(a.performedOn) || a.issue.issueId.localeCompare(b.issue.issueId))
    .map((line) => ({
      key: `${line.issue.issueId}:${line.issue.work.indexOf(line)}`,
      day: line.performedOn,
      subject: line.equipment ? line.equipment.x.label : `${line.part.class.label} (no record)`,
      part: partPathLabel(line.part),
      work: PART_WORK_TYPES[line.workType].label,
      vendor: line.vendor ?? "",
      price: line.price ?? null,
      partNotes: line.partWorkComment ?? "",
      comment: line.issue.issueComment,
      target: line.equipment
        ? { kind: "equipment" as const, key: line.equipment.equipmentKey }
        : { kind: "part" as const, key: line.part.partKey },
    }));
}

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatMoney(amount: number): string {
  return money.format(amount);
}

/** A cost cell: the total, and how many of the lines that take a price have one when some are missing. */
export function costText(stats: Stats): { total: string; missing: string } {
  const total = stats.costLines === 0 && stats.cost === 0 ? "" : formatMoney(stats.cost);
  const missing = stats.pricedLines < stats.costLines ? `${stats.pricedLines} of ${stats.costLines} priced` : "";
  return { total, missing };
}

/** The name the report titles use for the scope. */
export function scopeName(scope: ReportScope): string {
  switch (scope.kind) {
    case "class":
      return scope.label;
    case "equipment":
      return scope.equipment.x.label;
    case "part":
      return `${scope.part.class.label}: ${partPathLabel(scope.part)}`;
  }
}

/** The question a lens answers for this scope: the trigger's title and the dialog's. */
export function lensTitle(lens: ReportLens, scope: ReportScope): string {
  const name = scopeName(scope);
  switch (lens) {
    case "overTime":
      return scope.kind === "part"
        ? `How often is ${scope.part.name} being worked on?`
        : `How often am I working on ${name}?`;
    case "byEquipment":
      return scope.kind === "class"
        ? `Which ${name} units need the most work?`
        : scope.kind === "equipment"
          ? `How is ${name}'s work split across its onboard equipment?`
          : `Which units go through the most ${scope.part.name}?`;
    case "byPart":
      return scope.kind === "class"
        ? `Which ${name} parts need the most work?`
        : scope.kind === "equipment"
          ? `Which parts of ${name} get the most work?`
          : `Which sub-parts of ${scope.part.name} get the most work?`;
    case "byWorkType":
      return `What kind of work does ${name} get?`;
    case "byVendor":
      return `Which vendors do I use for ${name}?`;
    case "repeats":
      return scope.kind === "part"
        ? `How long does ${scope.part.name} last?`
        : `How long do ${name} parts last between repeats?`;
    case "rawLines":
      return `Every work line for ${name}`;
  }
}

export function lensBlurb(lens: ReportLens): string {
  switch (lens) {
    case "overTime":
      return "Issues, work and cost by month.";
    case "byEquipment":
      return "The busiest units first, with cost.";
    case "byPart":
      return "Parts rolled up their tree: how many to keep on hand.";
    case "byWorkType":
      return "Fixed, serviced, replaced and vendor repairs, with cost.";
    case "byVendor":
      return "Spend and lines per vendor, biggest first.";
    case "repeats":
      return "Days between repeat fixes of the same part on the same unit.";
    case "rawLines":
      return "Newest first, with vendor and price.";
  }
}

/** What the nested switch is called for this scope. */
export function nestedLabel(scope: ReportScope): string {
  return scope.kind === "part" ? "Include sub-parts" : "Include onboard equipment";
}
