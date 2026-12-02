import type { PayloadAction, UnknownAction } from "@reduxjs/toolkit";
import type { DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";

// Client safe. A delete can remove records of other entities (a deck takes its cards, a card can
// take a picture nothing else uses), and the slice that holds them must hear about it without
// importing the slice that started the delete. Every `remove` op returns a `DeletionResult`, so a
// slice matches on that shape instead of on one thunk.

export function isDeletionResult(value: unknown): value is DeletionResult {
  if (typeof value !== "object" || value === null || !("removed" in value)) return false;
  const { removed } = value;
  return (
    Array.isArray(removed) &&
    removed.every(
      (removal) =>
        typeof removal === "object" &&
        removal !== null &&
        typeof removal.entity === "string" &&
        Array.isArray(removal.keys),
    )
  );
}

/** A fulfilled thunk whose payload is a `DeletionResult`: any entity's `remove`. */
export function isDeletionResultAction(action: UnknownAction): action is PayloadAction<DeletionResult> {
  return action.type.endsWith("/fulfilled") && isDeletionResult(action.payload);
}

/** The keys of one entity that this delete removed, whether the entity was the target or cascaded. */
export function removedKeysFor({ result, entity }: { result: DeletionResult; entity: string }): Set<string> {
  return new Set(result.removed.filter((removal) => removal.entity === entity).flatMap((removal) => removal.keys));
}
