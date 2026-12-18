import type { PartDoc, SavePartParams } from "@/app/equipment/part/PartTypes";

type PartContent = Pick<PartDoc, "name" | "parentPartKey" | "brands" | "retired">;

/**
 * True when saving `incoming` would change nothing that is stored. The save op skips the write in
 * that case so `updatedAt` only moves when the content did.
 */
export function isSamePartContent({
  stored,
  incoming,
}: {
  stored: PartContent;
  incoming: Pick<SavePartParams, "name" | "parentPartKey" | "brands" | "retired">;
}): boolean {
  return (
    stored.name === incoming.name &&
    stored.parentPartKey === incoming.parentPartKey &&
    Boolean(stored.retired) === Boolean(incoming.retired) &&
    stored.brands.length === incoming.brands.length &&
    stored.brands.every(
      (brand, index) =>
        brand.brand === incoming.brands[index].brand && brand.comments === incoming.brands[index].comments,
    )
  );
}
