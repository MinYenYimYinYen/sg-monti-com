import type { RequestDisplayStatus } from "@/app/equipment/graph/classes/RequestUtils";
import { format, parseISO } from "date-fns";
import { PART_WORK_TYPES } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import type { PartWorkType } from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import { filterOptions, type ComboboxOption } from "@/style/components/filterOptions";

export type InboxFilter = "new" | "acknowledged" | "inProcess" | "allOpen" | "closed";

const FILTER_STATUSES: Record<InboxFilter, readonly RequestDisplayStatus[]> = {
  new: ["submitted"],
  acknowledged: ["acknowledged"],
  inProcess: ["in process"],
  allOpen: ["submitted", "acknowledged", "in process"],
  closed: ["closed"],
};

/** The requests the filter shows, newest filed first. */
export function requestsByFilter<T extends { x: { status: RequestDisplayStatus }; createdAt?: string }>(
  requests: T[],
  filter: InboxFilter,
): T[] {
  const shown = FILTER_STATUSES[filter];
  return requests
    .filter((request) => shown.includes(request.x.status))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** "3 issues, 1 work line": how much has been recorded against a record. Empty when nothing has. */
export function usageHint({ issues, work }: { issues: number; work: number }): string {
  const pieces: string[] = [];
  if (issues > 0) pieces.push(`${issues} ${issues === 1 ? "issue" : "issues"}`);
  if (work > 0) pieces.push(`${work} work ${work === 1 ? "line" : "lines"}`);
  return pieces.join(", ");
}

type SummaryLine = {
  part: PathPart;
  workType?: PartWorkType;
  performedOn: string;
  vendor?: string;
  price?: number;
  partWorkComment?: string;
};

/** A work line for the closed issue card: "Replaced · Hose reel > Swivel · 12/21/2026 · Acme · $12.50", and its note. */
export function workLineSummary(line: SummaryLine): { headline: string; note: string } {
  const pieces = [
    line.workType ? PART_WORK_TYPES[line.workType].label : "Not worked on",
    partPathLabel(line.part),
    format(parseISO(line.performedOn), "M/d/yyyy"),
  ];
  if (line.vendor) pieces.push(line.vendor);
  if (line.price !== undefined) pieces.push(`$${line.price.toFixed(2)}`);
  return { headline: pieces.join(" · "), note: line.partWorkComment?.trim() ?? "" };
}

type PathPart = { name: string; parent: PathPart | null };

/** "Hose reel > Swivel": the part under every ancestor, outermost first. */
export function partPathLabel(part: PathPart): string {
  const names: string[] = [];
  const seen = new Set<PathPart>();
  for (let node: PathPart | null = part; node && !seen.has(node); node = node.parent) {
    seen.add(node);
    names.unshift(node.name);
  }
  return names.join(" > ");
}

/** The parts of one class, sorted by their path so a child sits under its parent. */
export function partsForClass<T extends PathPart & { classKey: string }>(parts: T[], classKey: string): T[] {
  return parts
    .filter((part) => part.classKey === classKey)
    .sort((a, b) => partPathLabel(a).localeCompare(partPathLabel(b)));
}

/**
 * Narrows part options (labelled with their path, "Wheels > Back Left > Tire") by what was typed.
 * Text without a `>` is a word match over the whole path. Text with a `>` is a path: each typed name
 * must match the option's name at the same depth (word match, so "back" finds "Back Left"), and the
 * option may go deeper, so the children of a match stay listed. An option that is exactly the typed
 * path comes first.
 */
export function filterPartPaths(options: ComboboxOption[], query: string): ComboboxOption[] {
  if (!query.includes(">")) return filterOptions(options, query);
  const typed = query
    .split(">")
    .map((name) => name.trim())
    .filter((name) => name !== "");
  if (typed.length === 0) return options;

  const matching = options.filter((option) => {
    const levels = option.label.split(" > ");
    return (
      levels.length >= typed.length &&
      typed.every((name, index) => filterOptions([{ value: "", label: levels[index] }], name).length > 0)
    );
  });
  const isExact = (option: ComboboxOption) => {
    const levels = option.label.split(" > ");
    return levels.length === typed.length && levels.every((level, index) => level.toLowerCase() === typed[index].toLowerCase());
  };
  return [...matching.filter(isExact), ...matching.filter((option) => !isExact(option))];
}
