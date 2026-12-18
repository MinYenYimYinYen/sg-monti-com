import { filterOptions } from "@/style/components/filterOptions";

// Pure logic for the manage panel's tree lists. The components only render what this returns.

export type TreeItem = {
  key: string;
  /** The key of the item this one nests in. Missing or unknown means a root. */
  parentKey?: string;
  label: string;
  retired?: boolean;
  /** Groups roots under a header row (parts, by class). Items of one group share it. */
  headerKey?: string;
  headerLabel?: string;
  /** What is recorded against this item itself. */
  issues: number;
  work: number;
};

export type TreeRow = {
  key: string;
  label: string;
  kind: "node" | "header";
  /** 0 for a root (or a header), one more per level. */
  depth: number;
  hasChildren: boolean;
  isExpanded: boolean;
  retired: boolean;
  /** The item's own counts. */
  own: { issues: number; work: number };
  /** Its counts plus everything nested in it. Equal to `own` for a leaf. */
  rolled: { issues: number; work: number };
};

const byLabel = (a: { label: string }, b: { label: string }) => a.label.localeCompare(b.label, undefined, { numeric: true });

/** The keys above `key`, nearest first. Stops on a repeat, so a loop already in storage cannot hang it. */
export function ancestorKeys(key: string, parentByKey: ReadonlyMap<string, string | undefined>): string[] {
  const found: string[] = [];
  const seen = new Set<string>([key]);
  for (let cursor = parentByKey.get(key); cursor !== undefined && !seen.has(cursor); cursor = parentByKey.get(cursor)) {
    seen.add(cursor);
    found.push(cursor);
  }
  return found;
}

/**
 * The rows to show, depth first. A parent that does not exist makes a root, and a loop in storage is
 * broken at its first repeat (its smallest label becomes a root), so nothing disappears or hangs.
 *
 * - Retired items are hidden unless `showRetired`, they are `selectedKey`, or something shown is
 *   nested in them (an active Spray Rig stays reachable under a retired truck).
 * - A `query` keeps the items whose label matches every word, plus their ancestors, and opens those
 *   ancestors. Children of a match are not forced open.
 * - An item with a `headerKey` sits under a header row (collapsible, not selectable), keyed by that
 *   `headerKey`.
 */
export function buildTreeRows({
  items,
  expanded,
  query = "",
  showRetired,
  selectedKey = "",
}: {
  items: TreeItem[];
  expanded: ReadonlySet<string>;
  query?: string;
  showRetired: boolean;
  selectedKey?: string;
}): TreeRow[] {
  const byKey = new Map(items.map((item) => [item.key, item] as const));
  const parentOf = (item: TreeItem) => (item.parentKey !== undefined && byKey.has(item.parentKey) ? item.parentKey : undefined);
  const parentByKey = new Map(items.map((item) => [item.key, parentOf(item)] as const));

  // Retired items stay when they are selected, or when a kept item hangs under them.
  const kept = new Set<string>();
  for (const item of items) {
    if (!item.retired || showRetired || item.key === selectedKey) kept.add(item.key);
  }
  for (const key of [...kept]) for (const ancestor of ancestorKeys(key, parentByKey)) kept.add(ancestor);

  // A query narrows to matches and their ancestors, and opens those ancestors.
  const forcedOpen = new Set<string>();
  let shown = kept;
  if (query.trim() !== "") {
    const matching = new Set(
      filterOptions(
        items.filter((item) => kept.has(item.key)).map((item) => ({ value: item.key, label: item.label })),
        query,
      ).map((option) => option.value),
    );
    shown = new Set(matching);
    for (const key of matching) {
      for (const ancestor of ancestorKeys(key, parentByKey)) {
        shown.add(ancestor);
        forcedOpen.add(ancestor);
      }
    }
  }

  const visible = items.filter((item) => shown.has(item.key));
  const childrenOf = new Map<string, TreeItem[]>();
  const roots: TreeItem[] = [];
  for (const item of visible) {
    const parent = parentOf(item);
    if (parent !== undefined && shown.has(parent)) {
      const list = childrenOf.get(parent);
      if (list) list.push(item);
      else childrenOf.set(parent, [item]);
    } else {
      roots.push(item);
    }
  }

  // Counts of an item plus everything nested in it. `visited` guards a loop.
  const rolledCache = new Map<string, { issues: number; work: number }>();
  function rolledOf(item: TreeItem, visited: Set<string>): { issues: number; work: number } {
    const cached = rolledCache.get(item.key);
    if (cached) return cached;
    visited.add(item.key);
    let issues = item.issues;
    let work = item.work;
    for (const child of childrenOf.get(item.key) ?? []) {
      if (visited.has(child.key)) continue;
      const inner = rolledOf(child, visited);
      issues += inner.issues;
      work += inner.work;
    }
    const total = { issues, work };
    rolledCache.set(item.key, total);
    return total;
  }

  const rows: TreeRow[] = [];
  const emitted = new Set<string>();

  function emit(item: TreeItem, depth: number) {
    if (emitted.has(item.key)) return;
    emitted.add(item.key);
    const children = (childrenOf.get(item.key) ?? []).filter((child) => !emitted.has(child.key)).sort(byLabel);
    const isExpanded = children.length > 0 && (expanded.has(item.key) || forcedOpen.has(item.key));
    rows.push({
      key: item.key,
      label: item.label,
      kind: "node",
      depth,
      hasChildren: children.length > 0,
      isExpanded,
      retired: item.retired ?? false,
      own: { issues: item.issues, work: item.work },
      rolled: rolledOf(item, new Set()),
    });
    if (isExpanded) for (const child of children) emit(child, depth + 1);
  }

  function emitGroup(group: TreeItem[], depth: number) {
    const sorted = [...group].sort(byLabel);
    for (const item of sorted) emit(item, depth);
  }

  // A loop has no root: promote its smallest label so its members still show.
  const reachable = new Set<string>();
  const markReachable = (list: TreeItem[]) => {
    for (const item of list) {
      if (reachable.has(item.key)) continue;
      reachable.add(item.key);
      markReachable(childrenOf.get(item.key) ?? []);
    }
  };
  markReachable(roots);
  for (const item of [...visible].sort(byLabel)) {
    if (reachable.has(item.key)) continue;
    roots.push(item);
    markReachable([item]);
  }

  const headers = new Map<string, { label: string; roots: TreeItem[] }>();
  const plainRoots: TreeItem[] = [];
  for (const item of roots) {
    if (item.headerKey === undefined) {
      plainRoots.push(item);
      continue;
    }
    const group = headers.get(item.headerKey);
    if (group) group.roots.push(item);
    else headers.set(item.headerKey, { label: item.headerLabel ?? "", roots: [item] });
  }

  emitGroup(plainRoots, 0);
  for (const [headerKey, group] of [...headers].sort((a, b) => byLabel(a[1], b[1]))) {
    const isExpanded = expanded.has(headerKey) || query.trim() !== "";
    const rolled = group.roots.reduce(
      (sum, item) => {
        const inner = rolledOf(item, new Set());
        return { issues: sum.issues + inner.issues, work: sum.work + inner.work };
      },
      { issues: 0, work: 0 },
    );
    rows.push({
      key: headerKey,
      label: group.label,
      kind: "header",
      depth: 0,
      hasChildren: true,
      isExpanded,
      retired: false,
      own: { issues: 0, work: 0 },
      rolled,
    });
    if (isExpanded) emitGroup(group.roots, 1);
  }

  return rows;
}

/** The key of the header row a class's parts sit under. */
export function classHeaderKey(classKey: string): string {
  return `class:${classKey}`;
}
