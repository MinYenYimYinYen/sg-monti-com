import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDeletion/studyDeletionRegistry";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { isSameCardContent } from "@/app/studyDecks/studyCards/studyCardLogic";
import { parseCardKeyParams, parseDeckKeysParams, parseSaveParams } from "@/app/studyDecks/studyCards/studyCardSchema";
import { StudyCardModel } from "@/app/studyDecks/studyCards/StudyCardModel";
import type { StudyCardContract } from "@/app/studyDecks/studyCards/api/StudyCardContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StudyCardContract> = {
  getByDeck: {
    capability: can.studyCards.read,
    handler: async (rawParams) => {
      const parsed = parseDeckKeysParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const docs = await StudyCardModel.find({ deckKey: { $in: parsed.params.deckKeys } })
        .sort({ deckKey: 1, sortOrder: 1 })
        .lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.studyCards.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { cardKey, deckKey, sortOrder, prompt, answer, note, tags, image } = parsed.params;

      await connectToMongoDB();

      const stored = await StudyCardModel.findOne({ cardKey }).lean();
      if (stored && stored.deckKey !== deckKey) {
        throw validationError("A card stays in its deck. Make a copy in the other deck instead.");
      }
      if (stored && isSameCardContent({ stored, incoming: parsed.params })) {
        return { success: true, payload: cleanMongoObject(stored) };
      }

      // A card must not point at nothing. The deck is checked only on insert, because deleting a
      // deck deletes its cards, so a stored card always has its deck. This imports the deck model,
      // which a child normally does not: it is a read-only existence check, the same one a foreign
      // key would make (see 01_dataRequirements.md, "Layout and nesting rule").
      if (!stored && !(await StudyDeckModel.exists({ deckKey }))) {
        throw validationError("That deck no longer exists, so the card cannot be saved.");
      }
      if (image && !(await StoredImageModel.exists({ imageKey: image.imageKey }))) {
        throw validationError("That picture is not stored, so it cannot be put on a card.");
      }

      // `deckKey` is only written on insert, so an edit can never move the card.
      await StudyCardModel.updateOne(
        { cardKey },
        { $set: { sortOrder, prompt, answer, note, tags, image }, $setOnInsert: { deckKey } },
        { upsert: true },
      );

      const saved = await StudyCardModel.findOne({ cardKey }).lean();
      if (!saved) throw validationError("The card could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  assessRemove: {
    capability: can.studyCards.delete,
    handler: async (rawParams) => {
      const parsed = parseCardKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({ entity: "studyCard", keys: [parsed.params.cardKey] });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.studyCards.delete,
    handler: async (rawParams) => {
      const parsed = parseCardKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "studyCard", keys: [parsed.params.cardKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);
