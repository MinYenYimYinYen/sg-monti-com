import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { returnSampleData } from "@/app/equipment/_sample/returnSampleData";
import { sampleStore, upsertSample } from "@/app/equipment/_sample/sampleStore";
import { wouldCreateCycle } from "@/app/equipment/_lib/wouldCreateCycle";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { isSameEquipmentContent } from "@/app/equipment/equipment/equipmentLogic";
import { parseSaveParams } from "@/app/equipment/equipment/equipmentSchema";
import type { EquipmentContract } from "@/app/equipment/equipment/api/EquipmentContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<EquipmentContract> = {
  getAll: {
    capability: can.equipment.read,
    handler: async () => {
      if (returnSampleData) return { success: true, payload: sampleStore().equipment };
      await connectToMongoDB();
      const docs = await EquipmentModel.find().sort({ classKey: 1, equipmentId: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.equipment.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { equipmentKey, classKey, equipmentId, modelNumber, serialNumber, parentEquipmentKey, retired } =
        parsed.params;

      if (returnSampleData) {
        const saved = upsertSample({ list: sampleStore().equipment, keyField: "equipmentKey", params: parsed.params });
        return { success: true, payload: saved };
      }

      await connectToMongoDB();

      const stored = await EquipmentModel.findOne({ equipmentKey }).lean();
      if (stored) {
        if (stored.classKey !== classKey) {
          throw validationError("Equipment stays with its class. Add new equipment to use another class.");
        }
      } else if (!(await EquipmentClassModel.exists({ classKey }))) {
        throw validationError("That equipment class no longer exists, so equipment cannot be added to it.");
      }

      if (parentEquipmentKey !== undefined) {
        if (!(await EquipmentModel.exists({ equipmentKey: parentEquipmentKey }))) {
          throw validationError("That parent equipment no longer exists.");
        }
        const all = await EquipmentModel.find().select("equipmentKey parentEquipmentKey").lean();
        const parentByKey = new Map(all.map((item) => [item.equipmentKey, item.parentEquipmentKey] as const));
        if (wouldCreateCycle({ key: equipmentKey, parentKey: parentEquipmentKey, parentByKey })) {
          throw validationError("Equipment cannot be carried by itself or by something it carries.");
        }
      }

      if (!stored || !isSameEquipmentContent({ stored, incoming: parsed.params })) {
        // An optional property left out of the save is removed from storage, not left as it was.
        const optional = { modelNumber, serialNumber, parentEquipmentKey, retired };
        const present = Object.entries(optional).filter(([, value]) => value !== undefined);
        const absent = Object.entries(optional).filter(([, value]) => value === undefined);
        await EquipmentModel.updateOne(
          { equipmentKey },
          {
            $set: { equipmentId, ...Object.fromEntries(present) },
            ...(absent.length > 0 && { $unset: Object.fromEntries(absent.map(([name]) => [name, ""])) }),
            $setOnInsert: { classKey },
          },
          { upsert: true },
        );
      }

      const saved = await EquipmentModel.findOne({ equipmentKey }).lean();
      if (!saved) throw validationError("The equipment could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "equipment", capability: can.equipment.delete }),
};

export const POST = createRpcHandler(handlers);
