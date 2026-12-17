// Pure tree and date helpers for the equipment graph. Plain inputs and outputs, so they need no
// store and no built graph; the `x` classes are thin wrappers over them.

/** A part with the work recorded on it and the parts nested under it. */
export type PartNode<P, W> = {
  part: P;
  work: W[];
  children: PartNode<P, W>[];
};

export type WorkNode<W> = {
  work: W[];
  children: readonly WorkNode<W>[];
};

/**
 * The part tree for a set of work lines: every part that has a line, plus its ancestors so the
 * hierarchy reads hose reel > swivel. Roots are parts with no parent. Parts are visited once, so a
 * bad parent loop cannot recurse forever (saves already refuse one).
 */
export function buildPartTree<P extends { partKey: string; parent: P | null }, W extends { part: P }>({
  work,
}: {
  work: readonly W[];
}): PartNode<P, W>[] {
  const nodeByPartKey = new Map<string, PartNode<P, W>>();
  const roots: PartNode<P, W>[] = [];

  const nodeFor = (part: P): PartNode<P, W> => {
    const existing = nodeByPartKey.get(part.partKey);
    if (existing) return existing;
    const node: PartNode<P, W> = { part, work: [], children: [] };
    nodeByPartKey.set(part.partKey, node);
    if (part.parent) nodeFor(part.parent).children.push(node);
    else roots.push(node);
    return node;
  };

  for (const line of work) nodeFor(line.part).work.push(line);
  return roots;
}

/** The node's own work plus that of everything nested under it, each node counted once. */
export function workIncludingChildren<W>({ node }: { node: WorkNode<W> }): W[] {
  const collected: W[] = [];
  const seen = new Set<WorkNode<W>>();
  const visit = (current: WorkNode<W>) => {
    if (seen.has(current)) return;
    seen.add(current);
    collected.push(...current.work);
    current.children.forEach(visit);
  };
  visit(node);
  return collected;
}

/** Work performed on or after the day (`yyyy-MM-dd` strings compare in date order). */
export function workSince<W extends { performedOn: string }>({
  work,
  date,
}: {
  work: readonly W[];
  date: string;
}): W[] {
  return work.filter((line) => line.performedOn >= date);
}

/**
 * Work on every part of the class, across all equipment: the history of "all push spreaders". A
 * line's class is its part's class.
 */
export function workForClass<W extends { part: { classKey: string } }>({
  work,
  classKey,
}: {
  work: readonly W[];
  classKey: string;
}): W[] {
  return work.filter((line) => line.part.classKey === classKey);
}

/** Issues of the class, whether they name equipment of that class or the class itself. */
export function issuesForClass<I extends { class: { classKey: string } | null }>({
  issues,
  classKey,
}: {
  issues: readonly I[];
  classKey: string;
}): I[] {
  return issues.filter((issue) => issue.class?.classKey === classKey);
}

/** "Truck 8": the class label and the shop's number. */
export function equipmentLabel({ classLabel, equipmentId }: { classLabel: string; equipmentId: string }): string {
  return `${classLabel} ${equipmentId}`.trim();
}
