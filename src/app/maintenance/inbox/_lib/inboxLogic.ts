import { filterOptions, type ComboboxOption } from "@/style/components/filterOptions";

export type RequestStatus = "new" | "open" | "closed";

/** The requests with this status, newest filed first. */
export function requestsByStatus<T extends { x: { status: RequestStatus }; createdAt?: string }>(
  requests: T[],
  status: RequestStatus,
): T[] {
  return requests
    .filter((request) => request.x.status === status)
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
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
