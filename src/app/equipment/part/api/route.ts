import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { returnSampleData } from "@/app/equipment/_sample/returnSampleData";
import { sampleDeleteRefusal, sampleStore, upsertSample } from "@/app/equipment/_sample/sampleStore";
import { wouldCreateCycle } from "@/app/equipment/_lib/wouldCreateCycle";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { isSamePartContent } from "@/app/equipment/part/partLogic";
import { assessPartMerge, mergeParts } from "@/app/equipment/part/partMergeQueries";
import { parseMergeParams, parseSaveParams } from "@/app/equipment/part/partSchema";
import type { PartContract } from "@/app/equipment/part/api/PartContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<PartContract> = {
  getAll: {
    capability: can.parts.read,
    handler: async () => {
      if (returnSampleData) return { success: true, payload: sampleStore().parts };
      await connectToMongoDB();
      const docs = await PartModel.find().sort({ name: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.parts.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { partKey, classKey, parentPartKey, name, retired } = parsed.params;

      if (returnSampleData) {
        const saved = upsertSample({ list: sampleStore().parts, keyField: "partKey", params: parsed.params });
        return { success: true, payload: saved };
      }

      await connectToMongoDB();

      const stored = await PartModel.findOne({ partKey }).lean();
      if (stored) {
        if (stored.classKey !== classKey) {
          throw validationError("A part stays with its class. Add a new part to use it in another class.");
        }
      } else if (!(await EquipmentClassModel.exists({ classKey }))) {
        throw validationError("That equipment class no longer exists, so a part cannot be added to it.");
      }

      if (parentPartKey !== undefined) {
        const parent = await PartModel.findOne({ partKey: parentPartKey }).select("classKey").lean();
        if (!parent) throw validationError("That parent part no longer exists.");
        if (parent.classKey !== classKey) throw validationError("A part and its parent must be in the same class.");

        const classParts = await PartModel.find({ classKey }).select("partKey parentPartKey").lean();
        const parentByKey = new Map(classParts.map((part) => [part.partKey, part.parentPartKey] as const));
        if (wouldCreateCycle({ key: partKey, parentKey: parentPartKey, parentByKey })) {
          throw validationError("A part cannot sit under itself or under one of its own parts.");
        }
      }

      if (!stored || !isSamePartContent({ stored, incoming: parsed.params })) {
        // An optional property left out of the save is removed from storage, not left as it was.
        const absent = [parentPartKey === undefined && "parentPartKey", retired === undefined && "retired"].filter(
          (field): field is string => field !== false,
        );
        await PartModel.updateOne(
          { partKey },
          {
            $set: {
              name,
              ...(parentPartKey !== undefined && { parentPartKey }),
              ...(retired !== undefined && { retired }),
            },
            ...(absent.length > 0 && { $unset: Object.fromEntries(absent.map((field) => [field, ""])) }),
            $setOnInsert: { classKey },
          },
          { upsert: true },
        );
      }

      const saved = await PartModel.findOne({ partKey }).lean();
      if (!saved) throw validationError("The part could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  // Merge removes a record and rewrites the issues' work lines, so it takes the same `delete` as `remove`.
  assessMerge: {
    capability: can.parts.delete,
    handler: async (rawParams) => {
      const parsed = parseMergeParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      if (returnSampleData) throw sampleDeleteRefusal();
      await connectToMongoDB();
      const { childPartKeys: _childPartKeys, ...assessment } = await assessPartMerge(parsed.params);
      return { success: true, payload: assessment };
    },
  },

  merge: {
    capability: can.parts.delete,
    handler: async (rawParams) => {
      const parsed = parseMergeParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      if (returnSampleData) throw sampleDeleteRefusal();
      await connectToMongoDB();
      return { success: true, payload: await mergeParts(parsed.params) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "part", capability: can.parts.delete }),
};

export const POST = createRpcHandler(handlers);
