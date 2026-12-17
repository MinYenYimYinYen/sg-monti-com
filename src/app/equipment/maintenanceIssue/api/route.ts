import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { MaintenanceRequestModel } from "@/app/equipment/maintenanceRequest/MaintenanceRequestModel";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import { collectReferencedKeys, isSameIssueContent } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import { parseSaveParams } from "@/app/equipment/maintenanceIssue/maintenanceIssueSchema";
import type { MaintenanceIssueContract } from "@/app/equipment/maintenanceIssue/api/MaintenanceIssueContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<MaintenanceIssueContract> = {
  getAll: {
    capability: can.maintenanceIssues.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await MaintenanceIssueModel.find().sort({ createdAt: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.maintenanceIssues.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { issueId, requestId, equipmentKey, classKey, partKey, shopComment, closedOn, partWork } =
        parsed.params;

      await connectToMongoDB();

      const stored = await MaintenanceIssueModel.findOne({ issueId }).lean();
      if (stored && stored.requestId !== requestId) {
        throw validationError("An issue cannot move to another request.");
      }

      // An issue must not point at nothing. Equipment and parts are retired, not deleted, so a key
      // that is missing now was never saved.
      const referenced = collectReferencedKeys(parsed.params);
      const [requestCount, classCount, equipmentCount, partCount] = await Promise.all([
        MaintenanceRequestModel.countDocuments({ requestId }),
        classKey === undefined ? 0 : EquipmentClassModel.countDocuments({ classKey }),
        EquipmentModel.countDocuments({ equipmentKey: { $in: referenced.equipmentKeys } }),
        PartModel.countDocuments({ partKey: { $in: referenced.partKeys } }),
      ]);
      if (requestCount !== 1) throw validationError("The request for this issue no longer exists.");
      if (classKey !== undefined && classCount !== 1) {
        throw validationError("The equipment class on this issue no longer exists.");
      }
      if (equipmentCount !== referenced.equipmentKeys.length) {
        throw validationError("Some of the equipment on this issue no longer exists.");
      }
      if (partCount !== referenced.partKeys.length) {
        throw validationError("Some of the parts on this issue no longer exist.");
      }

      if (!stored || !isSameIssueContent({ stored, incoming: parsed.params })) {
        // An optional property left out of the save is removed from storage, not left as it was.
        const optional = { equipmentKey, classKey, partKey, closedOn };
        const present = Object.entries(optional).filter(([, value]) => value !== undefined);
        const absent = Object.entries(optional).filter(([, value]) => value === undefined);
        await MaintenanceIssueModel.updateOne(
          { issueId },
          {
            $set: { shopComment, partWork, ...Object.fromEntries(present) },
            ...(absent.length > 0 && { $unset: Object.fromEntries(absent.map(([name]) => [name, ""])) }),
            $setOnInsert: { requestId },
          },
          { upsert: true },
        );
      }

      const saved = await MaintenanceIssueModel.findOne({ issueId }).lean();
      if (!saved) throw validationError("The issue could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },
};

export const POST = createRpcHandler(handlers);
