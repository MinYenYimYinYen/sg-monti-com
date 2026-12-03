/**
 * Pure checks for a "put these in this order" request, shared by every ordered list (sections in a
 * deck, cards in a section). The request carries the **complete** list of keys in the new order, not
 * a single move, so one write renumbers everything and a stale screen cannot drop what another
 * screen added.
 */

/**
 * Why `requestedKeys` cannot be applied to what is stored, or null when it can. It must hold exactly
 * the stored keys, each once: a key that is missing or extra means the list the user saw is out of date.
 */
export function findReorderProblem({
  storedKeys,
  requestedKeys,
}: {
  storedKeys: string[];
  requestedKeys: string[];
}): string | null {
  if (new Set(requestedKeys).size !== requestedKeys.length) return "The order names the same item twice.";
  const stored = new Set(storedKeys);
  const hasSameKeys = requestedKeys.length === stored.size && requestedKeys.every((key) => stored.has(key));
  if (!hasSameKeys) return "The list changed since you loaded it. Reload it and try again.";
  return null;
}

/** The position for a new item at the end of a list: one more than the largest, or 0 for an empty list. Gaps are fine, only the order matters. */
export function nextSortOrder(sortOrders: number[]): number {
  return sortOrders.length === 0 ? 0 : sortOrders.reduce((largest, order) => Math.max(largest, order)) + 1;
}

/**
 * `keys` with `key` moved to position `toIndex`, for the complete list a reorder request carries.
 * Null when there is nothing to do: `key` is not in the list, `toIndex` is outside it, or `key` is
 * already there. A caller then keeps what it has and sends nothing.
 */
export function moveKeyToIndex({
  keys,
  key,
  toIndex,
}: {
  keys: string[];
  key: string;
  toIndex: number;
}): string[] | null {
  const from = keys.indexOf(key);
  if (from === -1 || toIndex < 0 || toIndex >= keys.length || from === toIndex) return null;
  const moved = [...keys];
  moved.splice(from, 1);
  moved.splice(toIndex, 0, key);
  return moved;
}

/**
 * The position each key has in `requestedKeys`, which is what the server writes when it accepts the
 * order, so a slice can show the new order before the server answers. Null when the order cannot be
 * applied to what is stored (see `findReorderProblem`): the slice then changes nothing and the
 * server refuses the request as it always would.
 */
export function optimisticPositions({
  storedKeys,
  requestedKeys,
}: {
  storedKeys: string[];
  requestedKeys: string[];
}): Map<string, number> | null {
  if (findReorderProblem({ storedKeys, requestedKeys }) !== null) return null;
  return new Map(requestedKeys.map((key, position) => [key, position] as const));
}

/** The keys whose stored position is not the one the new order gives them, with that position. */
export function keysNeedingNewPosition({
  storedPositions,
  requestedKeys,
}: {
  storedPositions: Map<string, number>;
  requestedKeys: string[];
}): { key: string; position: number }[] {
  return requestedKeys.flatMap((key, position) => (storedPositions.get(key) === position ? [] : [{ key, position }]));
}
