import type { SaveEquipmentClassParams } from "@/app/equipment/equipmentClass/EquipmentClassTypes";
import type { SaveEquipmentParams } from "@/app/equipment/equipment/EquipmentTypes";
import type { SavePartParams } from "@/app/equipment/part/PartTypes";

/** What the create dialog calls to make something new. Each resolves the new key, or null on failure. */
export type Creators = {
  createClass: (label: string) => Promise<string | null>;
  createEquipment: (params: Omit<SaveEquipmentParams, "equipmentKey">) => Promise<string | null>;
  createPart: (params: Omit<SavePartParams, "partKey" | "brands">) => Promise<string | null>;
};

type Saves = {
  saveEquipmentClass: (params: SaveEquipmentClassParams) => Promise<boolean>;
  saveEquipment: (params: SaveEquipmentParams) => Promise<boolean>;
  savePart: (params: SavePartParams) => Promise<boolean>;
};

/**
 * Creates classes, equipment and parts for the create dialog. The server checks that what a record
 * points at exists, so a caller that needs a new class awaits `createClass` before `createEquipment`.
 * A failure has already been shown to the user by the thunk, so it only resolves null. Nothing here
 * stops a duplicate: the dialog refuses one (`targetPickerLogic`).
 */
export function useCreateOnTheFly({ saveEquipmentClass, saveEquipment, savePart }: Saves): Creators {
  async function createClass(label: string) {
    const classKey = crypto.randomUUID();
    return (await saveEquipmentClass({ classKey, label: label.trim() })) ? classKey : null;
  }

  async function createEquipment(params: Omit<SaveEquipmentParams, "equipmentKey">) {
    const equipmentKey = crypto.randomUUID();
    return (await saveEquipment({ ...params, equipmentKey })) ? equipmentKey : null;
  }

  async function createPart(params: Omit<SavePartParams, "partKey" | "brands">) {
    const partKey = crypto.randomUUID();
    return (await savePart({ ...params, partKey, brands: [] })) ? partKey : null;
  }

  return { createClass, createEquipment, createPart };
}
