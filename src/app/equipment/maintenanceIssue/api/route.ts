import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { equipmentRemovalHandlers } from "@/app/equipment/deletion/equipmentRemovalHandlers";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { returnSampleData } from "@/app/equipment/_sample/returnSampleData";
import { SAMPLE_KEVIN_SA_ID } from "@/app/equipment/_sample/sampleData";
import { sampleStore, upsertSample } from "@/app/equipment/_sample/sampleStore";
import { EquipmentClassModel } from "@/app/equipment/equipmentClass/EquipmentClassModel";
import { EquipmentModel } from "@/app/equipment/equipment/EquipmentModel";
import { PartModel } from "@/app/equipment/part/PartModel";
import { MaintenanceRequestModel } from "@/app/equipment/maintenanceRequest/MaintenanceRequestModel";
import { MaintenanceIssueModel } from "@/app/equipment/maintenanceIssue/MaintenanceIssueModel";
import { collectReferencedKeys, isSameIssueContent, issueCloseProblem } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import { parseSaveParams, parseSetClosedParams } from "@/app/equipment/maintenanceIssue/maintenanceIssueSchema";
import { resolveAuthorSaId } from "@/app/equipment/maintenanceRequest/maintenanceRequestAuthor";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import type { MaintenanceIssueContract } from "@/app/equipment/maintenanceIssue/api/MaintenanceIssueContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<MaintenanceIssueContract> = {
  getAll: {
    capability: can.maintenanceIssues.read,
    handler: async () => {
      if (returnSampleData) return { success: true, payload: sampleStore().issues };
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
      const { issueId, requestId, equipmentKey, classKey, issueComment, partWork } =
        parsed.params;

      if (returnSampleData) {
        const { issues } = sampleStore();
        const existing = issues.find((issue) => issue.issueId === issueId);
        if (existing?.closedOn !== undefined) throw validationError("Re-open this issue before changing it.");
        if (existing && existing.requestId !== requestId) throw validationError("An issue cannot move to another request.");
        const saved = upsertSample({ list: issues, keyField: "issueId", params: parsed.params });
        return { success: true, payload: saved };
      }

      await connectToMongoDB();

      const stored = await MaintenanceIssueModel.findOne({ issueId }).lean();
      if (stored && stored.requestId !== requestId) {
        throw validationError("An issue cannot move to another request.");
      }
      if (stored?.closedOn !== undefined) throw validationError("Re-open this issue before changing it.");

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
        const optional = { equipmentKey, classKey };
        const present = Object.entries(optional).filter(([, value]) => value !== undefined);
        const absent = Object.entries(optional).filter(([, value]) => value === undefined);
        await MaintenanceIssueModel.updateOne(
          { issueId },
          {
            $set: { issueComment, partWork, ...Object.fromEntries(present) },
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

  setClosed: {
    capability: can.maintenanceIssues.write,
    handler: async (rawParams) => {
      const parsed = parseSetClosedParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { issueId, closed, credentials } = parsed.params;

      if (returnSampleData) {
        const { issues } = sampleStore();
        const stored = issues.find((issue) => issue.issueId === issueId);
        if (!stored) throw validationError("That issue no longer exists.");
        if ((stored.closedOn !== undefined) === closed) return { success: true, payload: stored };
        const closeProblem = closed ? issueCloseProblem(stored) : null;
        if (closeProblem) throw validationError(closeProblem);
        const { closedOn: _closedOn, closedBySaId: _closedBySaId, ...open } = stored;
        const moved = upsertSample({
          list: issues,
          keyField: "issueId",
          params: closed ? { ...open, closedOn: dateStrings.today(), closedBySaId: SAMPLE_KEVIN_SA_ID } : open,
        });
        return { success: true, payload: moved };
      }

      await connectToMongoDB();

      const stored = await MaintenanceIssueModel.findOne({ issueId }).lean();
      if (!stored) throw validationError("That issue no longer exists.");
      const isClosed = stored.closedOn !== undefined;
      if (isClosed === closed) return { success: true, payload: cleanMongoObject(stored) };
      // Checked before the sign-in, so nobody is asked for a password just to be refused.
      const closeProblem = closed ? issueCloseProblem(stored) : null;
      if (closeProblem) throw validationError(closeProblem);

      const verb = closed ? "close issues" : "re-open issues";
      const closedBySaId = await resolveAuthorSaId({ credentials, required: can.maintenanceIssues.write, verb });
      await MaintenanceIssueModel.updateOne(
        { issueId },
        closed
          ? { $set: { closedOn: dateStrings.today(), closedBySaId } }
          : { $unset: { closedOn: "", closedBySaId: "" } },
      );

      const saved = await MaintenanceIssueModel.findOne({ issueId }).lean();
      if (!saved) throw validationError("The issue could not be updated. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  ...equipmentRemovalHandlers({ entity: "maintenanceIssue", capability: can.maintenanceIssues.delete }),
};

export const POST = createRpcHandler(handlers);
