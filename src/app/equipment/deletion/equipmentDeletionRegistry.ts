import { assessDeletion, executeDeletion } from "@/lib/relationalDelete/relationalDelete";
import type { DeletionRegistry } from "@/lib/relationalDelete/relationalDeleteTypes";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { MaintenanceRequestModel } from "@/app/equipment/maintenanceRequest/MaintenanceRequestModel";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import type { EquipmentDeletionEntity } from "@/app/equipment/deletion/equipmentDeletionTypes";

// Server only. The one place that knows how the equipment records relate to each other when one is
// deleted. The rules and the reasoning are in src/lib/relationalDelete/relationalDelete.readme.md.
//
// The split: the tree is cascaded, history is blocked. Nested equipment, child parts and a class's
// parts go with their parent. An issue or work line that names equipment or a part blocks deleting
// it (retire it instead), and so does equipment of a class. A request owns its issues, so deleting
// one is the explicit way to remove that history. Equipment and parts are meant to be retired; delete
// is for errant entries.
//
// A new module is not finished until its delete rules are in this file.

const registry: DeletionRegistry<EquipmentDeletionEntity> = {
  equipmentClass: {
    label: { singular: "equipment class", plural: "equipment classes" },
    deleteKeys: async (classKeys) => {
      await EquipmentClassModel.deleteMany({ classKey: { $in: classKeys } });
    },
    children: [
      {
        // The class's parts are its library: they go with it, nested ones included.
        entity: "part",
        rule: "cascade",
        findKeys: async (classKeys) => {
          const partKeys: string[] = await PartModel.distinct("partKey", { classKey: { $in: classKeys } });
          return partKeys;
        },
      },
      {
        entity: "equipment",
        rule: "block",
        findKeys: async (classKeys) => {
          const equipmentKeys: string[] = await EquipmentModel.distinct("equipmentKey", {
            classKey: { $in: classKeys },
          });
          return equipmentKeys;
        },
      },
      {
        // An issue that names the class directly (unnumbered equipment). Issues on equipment of the
        // class are reached through the equipment, which already blocks.
        entity: "maintenanceIssue",
        rule: "block",
        findKeys: async (classKeys) => {
          const issueKeys: string[] = await MaintenanceIssueModel.distinct("issueId", {
            classKey: { $in: classKeys },
          });
          return issueKeys;
        },
      },
    ],
  },
  part: {
    label: { singular: "part", plural: "parts" },
    deleteKeys: async (partKeys) => {
      await PartModel.deleteMany({ partKey: { $in: partKeys } });
    },
    children: [
      {
        entity: "part",
        rule: "cascade",
        findKeys: async (partKeys) => {
          const childKeys: string[] = await PartModel.distinct("partKey", { parentPartKey: { $in: partKeys } });
          return childKeys;
        },
      },
      {
        // An issue about the part, or a work line done on it.
        entity: "maintenanceIssue",
        rule: "block",
        findKeys: async (partKeys) => {
          const issueKeys: string[] = await MaintenanceIssueModel.distinct("issueId", {
            $or: [{ partKey: { $in: partKeys } }, { "partWork.partKey": { $in: partKeys } }],
          });
          return issueKeys;
        },
      },
    ],
  },
  equipment: {
    label: { singular: "piece of equipment", plural: "pieces of equipment" },
    deleteKeys: async (equipmentKeys) => {
      await EquipmentModel.deleteMany({ equipmentKey: { $in: equipmentKeys } });
    },
    children: [
      {
        entity: "equipment",
        rule: "cascade",
        findKeys: async (equipmentKeys) => {
          const childKeys: string[] = await EquipmentModel.distinct("equipmentKey", {
            parentEquipmentKey: { $in: equipmentKeys },
          });
          return childKeys;
        },
      },
      {
        // An issue about the equipment, or a work line recorded against it.
        entity: "maintenanceIssue",
        rule: "block",
        findKeys: async (equipmentKeys) => {
          const issueKeys: string[] = await MaintenanceIssueModel.distinct("issueId", {
            $or: [{ equipmentKey: { $in: equipmentKeys } }, { "partWork.equipmentKey": { $in: equipmentKeys } }],
          });
          return issueKeys;
        },
      },
    ],
  },
  maintenanceRequest: {
    label: { singular: "request", plural: "requests" },
    deleteKeys: async (requestIds) => {
      await MaintenanceRequestModel.deleteMany({ requestId: { $in: requestIds } });
    },
    // The issues Kevin pulled out of the note belong to it and go with it, work lines included.
    children: [
      {
        entity: "maintenanceIssue",
        rule: "cascade",
        findKeys: async (requestIds) => {
          const issueKeys: string[] = await MaintenanceIssueModel.distinct("issueId", {
            requestId: { $in: requestIds },
          });
          return issueKeys;
        },
      },
    ],
  },
  maintenanceIssue: {
    label: { singular: "issue", plural: "issues" },
    // The work lines are embedded in the issue, so they go with it.
    deleteKeys: async (issueIds) => {
      await MaintenanceIssueModel.deleteMany({ issueId: { $in: issueIds } });
    },
    // Nothing points at an issue.
    children: [],
  },
};

/** What deleting these records would do. Reads only. The caller has already connected to the database. */
export function assessEquipmentDeletion({ entity, keys }: { entity: EquipmentDeletionEntity; keys: string[] }) {
  return assessDeletion({ registry, entity, keys });
}

/** Deletes these records and whatever cascades from them, unless something blocks it. The caller has already connected to the database. */
export function executeEquipmentDeletion({ entity, keys }: { entity: EquipmentDeletionEntity; keys: string[] }) {
  return executeDeletion({ registry, entity, keys });
}
