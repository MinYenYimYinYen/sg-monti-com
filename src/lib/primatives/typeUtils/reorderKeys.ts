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
