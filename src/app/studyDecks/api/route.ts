import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDeletion/studyDeletionRegistry";
import { isSameDeckContent } from "@/app/studyDecks/studyDeckLogic";
import { parseDeckKeyParams, parseSaveParams } from "@/app/studyDecks/studyDeckSchema";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import type { StudyDeckContract } from "@/app/studyDecks/api/StudyDeckContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StudyDeckContract> = {
  getAll: {
    capability: can.studyDecks.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await StudyDeckModel.find().sort({ title: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.studyDecks.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { deckKey, title, description, status } = parsed.params;

      await connectToMongoDB();

      const stored = await StudyDeckModel.findOne({ deckKey }).lean();
      if (stored && isSameDeckContent({ stored, incoming: parsed.params })) {
        return { success: true, payload: cleanMongoObject(stored) };
      }

      // The author is only needed (and only looked up) when the deck is new, and `$setOnInsert`
      // keeps a later edit by someone else from replacing it.
      const createdBySaId = stored ? stored.createdBySaId : await getCurrentUserSaId();
      await StudyDeckModel.updateOne(
        { deckKey },
        { $set: { title, description, status }, $setOnInsert: { createdBySaId } },
        { upsert: true },
      );

      const saved = await StudyDeckModel.findOne({ deckKey }).lean();
      if (!saved) throw validationError("The deck could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  assessRemove: {
    capability: can.studyDecks.delete,
    handler: async (rawParams) => {
      const parsed = parseDeckKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({ entity: "studyDeck", keys: [parsed.params.deckKey] });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.studyDecks.delete,
    handler: async (rawParams) => {
      const parsed = parseDeckKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "studyDeck", keys: [parsed.params.deckKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);
