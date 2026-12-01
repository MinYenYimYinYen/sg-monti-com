import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { checkImageUpload } from "@/app/storedImage/_lib/checkImageUpload";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDeletion/studyDeletionRegistry";
import { parseCreateParams, parseImageKeyParams } from "@/app/storedImage/storedImageSchema";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import type { StoredImageContract } from "@/app/storedImage/api/StoredImageContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StoredImageContract> = {
  getAll: {
    capability: can.storedImage.read,
    handler: async () => {
      await connectToMongoDB();
      // `data` is excluded so the bytes can never reach a list payload.
      const docs = await StoredImageModel.find().select({ data: 0 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  create: {
    capability: can.storedImage.write,
    handler: async (rawParams) => {
      const parsed = parseCreateParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { imageKey, mimeType, widthPx, heightPx, dataBase64 } = parsed.params;

      const checked = checkImageUpload({ dataBase64, mimeType });
      if (!checked.ok) throw validationError(checked.message);

      const uploadedBySaId = await getCurrentUserSaId();
      await connectToMongoDB();

      // One atomic, insert-only step. `$setOnInsert` writes nothing when the key already exists, and
      // `timestamps: false` keeps a repeat from bumping `updatedAt`, so we set both timestamps
      // ourselves on insert. The filter supplies `imageKey`.
      const now = new Date();
      await StoredImageModel.updateOne(
        { imageKey },
        {
          $setOnInsert: {
            mimeType,
            widthPx,
            heightPx,
            byteLength: checked.bytes.length,
            data: checked.bytes,
            uploadedBySaId,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true, timestamps: false },
      );

      const stored = await StoredImageModel.findOne({ imageKey }).select({ data: 0 }).lean();
      if (!stored) throw validationError("The picture could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(stored) };
    },
  },

  assessRemove: {
    capability: can.storedImage.delete,
    handler: async (rawParams) => {
      const parsed = parseImageKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({ entity: "storedImage", keys: [parsed.params.imageKey] });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.storedImage.delete,
    handler: async (rawParams) => {
      const parsed = parseImageKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "storedImage", keys: [parsed.params.imageKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);
