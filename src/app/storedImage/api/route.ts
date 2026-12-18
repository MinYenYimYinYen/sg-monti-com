import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { checkImageUpload } from "@/app/storedImage/_lib/checkImageUpload";
import { storeImageBytes } from "@/app/storedImage/_lib/storeImageBytes";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDecks/deletion/studyDeletionRegistry";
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

      const stored = await storeImageBytes({ imageKey, mimeType, widthPx, heightPx, bytes: checked.bytes });
      return { success: true, payload: stored };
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
