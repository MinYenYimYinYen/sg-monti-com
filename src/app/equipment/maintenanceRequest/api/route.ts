import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { resolveAuthorSaId, resolveReportedBySaId } from "@/app/equipment/maintenanceRequest/maintenanceRequestAuthor";
import { MaintenanceRequestModel } from "@/app/equipment/maintenanceRequest/MaintenanceRequestModel";
import { statusMoveProblem } from "@/app/equipment/maintenanceRequest/maintenanceRequestLogic";
import { parseSaveParams, parseSetStatusParams } from "@/app/equipment/maintenanceRequest/maintenanceRequestSchema";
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
        { $setOnInsert: { techComment, reportedBySaId, status: "submitted" } },
        { upsert: true },
      );

      const saved = await MaintenanceRequestModel.findOne({ requestId }).lean();
      if (!saved) throw validationError("The request could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  setStatus: {
    // The shop's right, not the tech's: a tech can file a note but not move its status.
    capability: can.maintenanceIssues.write,
    handler: async (rawParams) => {
      const parsed = parseSetStatusParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { requestId, status, credentials } = parsed.params;

      await connectToMongoDB();

      const stored = await MaintenanceRequestModel.findOne({ requestId }).lean();
      if (!stored) throw validationError("That request no longer exists.");
      const problem = statusMoveProblem(stored.status, status);
      if (problem) throw validationError(problem);
      if ((stored.status ?? "submitted") === status) return { success: true, payload: cleanMongoObject(stored) };

      const stamp = status === "acknowledged" ? "acknowledgedAt" : "closedAt";
      // Closing is signed: on a kiosk the closer typed their own login. Acknowledging records no author.
      const closedBy =
        status === "closed"
          ? {
              closedBySaId: await resolveAuthorSaId({
                credentials,
                required: can.maintenanceIssues.write,
                verb: "close requests",
              }),
            }
          : {};
      await MaintenanceRequestModel.updateOne(
        { requestId },
        { $set: { status, [stamp]: new Date().toISOString(), ...closedBy } },
      );

      const saved = await MaintenanceRequestModel.findOne({ requestId }).lean();
      if (!saved) throw validationError("The request could not be updated. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "maintenanceRequest", capability: can.maintenanceRequests.delete }),
};

export const POST = createRpcHandler(handlers);
