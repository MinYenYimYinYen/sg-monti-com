import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { mergeEquipmentClasses } from "@/app/equipment/equipmentClass/equipmentClassMergeQueries";
import { parseMergeParams, parseSaveParams } from "@/app/equipment/equipmentClass/equipmentClassSchema";
import type { EquipmentClassContract } from "@/app/equipment/equipmentClass/api/EquipmentClassContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<EquipmentClassContract> = {
  getAll: {
    capability: can.equipmentClasses.read,
    handler: async () => {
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

  // Merge removes a record and rewrites what points at it, so it takes the same `delete` as `remove`.
  merge: {
    capability: can.equipmentClasses.delete,
    handler: async (rawParams) => {
      const parsed = parseMergeParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      await connectToMongoDB();
      return { success: true, payload: await mergeEquipmentClasses(parsed.params) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "equipmentClass", capability: can.equipmentClasses.delete }),
};

export const POST = createRpcHandler(handlers);
