/**
 * True when giving `key` the parent `parentKey` would make a loop (a thing that is its own
 * ancestor). `parentByKey` maps each stored key to its parent key; a root is absent or `undefined`.
 * Shared by parts and equipment, which both nest by an optional parent.
 */
export function wouldCreateCycle({
  key,
  parentKey,
  parentByKey,
}: {
  key: string;
  parentKey: string | undefined;
  parentByKey: ReadonlyMap<string, string | undefined>;
}): boolean {
  const visited = new Set<string>();
  let cursor = parentKey;
  while (cursor !== undefined) {
    if (cursor === key) return true;
    // A loop already in storage that does not include `key` would never end: stop on a repeat.
    if (visited.has(cursor)) return false;
    visited.add(cursor);
    cursor = parentByKey.get(cursor);
  }
  return false;
}
