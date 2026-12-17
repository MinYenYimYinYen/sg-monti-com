import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { resolveReportedBySaId } from "@/app/equipment/maintenanceRequest/maintenanceRequestAuthor";
import { MaintenanceRequestModel } from "@/app/equipment/maintenanceRequest/MaintenanceRequestModel";
import { parseSaveParams } from "@/app/equipment/maintenanceRequest/maintenanceRequestSchema";
import type { MaintenanceRequestContract } from "@/app/equipment/maintenanceRequest/api/MaintenanceRequestContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<MaintenanceRequestContract> = {
  getAll: {
    capability: can.maintenanceRequests.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await MaintenanceRequestModel.find().sort({ createdAt: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.maintenanceRequests.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { requestId, techComment, credentials } = parsed.params;

      await connectToMongoDB();

      // A request is filed once and never rewritten, so a repeat of the same key (a retry) writes
      // nothing and does not ask for credentials again.
      const stored = await MaintenanceRequestModel.findOne({ requestId }).lean();
      if (stored) return { success: true, payload: cleanMongoObject(stored) };

      const reportedBySaId = await resolveReportedBySaId(credentials);
      await MaintenanceRequestModel.updateOne(
        { requestId },
        { $setOnInsert: { techComment, reportedBySaId } },
        { upsert: true },
      );

      const saved = await MaintenanceRequestModel.findOne({ requestId }).lean();
      if (!saved) throw validationError("The request could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },
};

export const POST = createRpcHandler(handlers);
