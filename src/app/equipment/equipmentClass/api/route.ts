import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { returnSampleData } from "@/app/equipment/_sample/returnSampleData";
import { sampleStore, upsertSample } from "@/app/equipment/_sample/sampleStore";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { parseSaveParams } from "@/app/equipment/equipmentClass/equipmentClassSchema";
import type { EquipmentClassContract } from "@/app/equipment/equipmentClass/api/EquipmentClassContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<EquipmentClassContract> = {
  getAll: {
    capability: can.equipmentClasses.read,
    handler: async () => {
      if (returnSampleData) return { success: true, payload: sampleStore().classes };
      await connectToMongoDB();
      const docs = await EquipmentClassModel.find().sort({ label: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.equipmentClasses.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { classKey, label, retired } = parsed.params;

      if (returnSampleData) {
        const saved = upsertSample({ list: sampleStore().classes, keyField: "classKey", params: parsed.params });
        return { success: true, payload: saved };
      }

      await connectToMongoDB();

      const stored = await EquipmentClassModel.findOne({ classKey }).lean();
      if (!stored || stored.label !== label || Boolean(stored.retired) !== Boolean(retired)) {
        // An optional property left out of the save is removed from storage, not left as it was.
        await EquipmentClassModel.updateOne(
          { classKey },
          {
            $set: { label, ...(retired !== undefined && { retired }) },
            ...(retired === undefined && { $unset: { retired: "" } }),
          },
          { upsert: true },
        );
      }

      const saved = await EquipmentClassModel.findOne({ classKey }).lean();
      if (!saved) throw validationError("The equipment class could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "equipmentClass", capability: can.equipmentClasses.delete }),
};

export const POST = createRpcHandler(handlers);
