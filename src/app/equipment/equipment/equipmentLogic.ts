import type { EquipmentDoc, SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";

type EquipmentContent = Pick<
  EquipmentDoc,
  "equipmentId" | "modelNumber" | "serialNumber" | "parentEquipmentKey" | "retired"
>;

/**
 * True when saving `incoming` would change nothing that is stored. Not retired is the same as
 * never set. The save op skips the write in that case so `updatedAt` only moves when the content did.
 */
export function isSameEquipmentContent({
  stored,
  incoming,
}: {
  stored: EquipmentContent;
  incoming: Pick<SaveEquipmentParams, keyof EquipmentContent>;
}): boolean {
  return (
    stored.equipmentId === incoming.equipmentId &&
    stored.modelNumber === incoming.modelNumber &&
    stored.serialNumber === incoming.serialNumber &&
    stored.parentEquipmentKey === incoming.parentEquipmentKey &&
    Boolean(stored.retired) === Boolean(incoming.retired)
  );
}
