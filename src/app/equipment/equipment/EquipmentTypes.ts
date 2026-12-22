import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A thing the shop can tell apart, by a shop number or a serial: Truck 8, the Toro. A component with
 * no identity of its own is a Part, and a kind of equipment the shop does not number (push
 * spreaders) has no record: an issue about one names its class instead. A carried thing (the Toro
 * on Truck 8) is still its own Equipment, nested by `parentEquipmentKey`, which is informational and
 * may change.
 *
 * `equipmentId` is the shop's number (8, a whole number from 1), shown as `{class label} {equipmentId}`. `equipmentKey`
 * is the stored identity. A serial number is never a key: it can be missing or wrong.
 *
 * Points at its class by `classKey` only, never by the class's type. `classKey` cannot change once
 * saved. `retired` is preferred over deleting, since issues and work lines point here.
 */
export type EquipmentDoc = CreatedUpdated & {
  equipmentKey: string;
  classKey: string;
  equipmentId: number;
  modelNumber?: string;
  serialNumber?: string;
  parentEquipmentKey?: string;
  retired?: boolean;
};

/** What the client sends to save a piece of equipment. The key is minted client-side. */
export type SaveEquipmentParams = {
  equipmentKey: string;
  classKey: string;
  equipmentId: number;
  modelNumber?: string;
  serialNumber?: string;
  parentEquipmentKey?: string;
  retired?: boolean;
};

/** Merge the equipment `fromKey` into `intoKey` (same class). The survivor keeps its own number and details. */
export type MergeEquipmentParams = { fromKey: string; intoKey: string };

/** What a merge did, so the client can update without reloading the equipment. */
export type EquipmentMergeResult = {
  fromKey: string;
  intoKey: string;
  /** The equipment that was carried by the piece that went and is now carried by the survivor. */
  childEquipmentKeys: string[];
  issues: number;
  workLines: number;
};
