import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A kind of equipment (Truck, Toro). Data, not a code union, so a class can be added without a
 * release. It knows nothing about parts or requests: they point at it by `classKey`.
 */
export type EquipmentClassDoc = CreatedUpdated & {
  classKey: string;
  label: string;
  /** Hidden from pickers instead of deleted, since parts, equipment and issues point at the class. */
  retired?: boolean;
};

/** What the client sends to save a class. The key is minted client-side. */
export type SaveEquipmentClassParams = {
  classKey: string;
  label: string;
  retired?: boolean;
};
