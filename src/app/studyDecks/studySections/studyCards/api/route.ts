import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDecks/deletion/studyDeletionRegistry";
import { findReorderProblem, keysNeedingNewPosition } from "@/lib/primatives/typeUtils/reorderKeys";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import { StudySectionModel } from "@/app/studyDecks/studySections/StudySectionModel";
import { findReplacedImageKey, isSameCardContent } from "@/app/studyDecks/studySections/studyCards/studyCardLogic";
import { sweepReplacedCardImage } from "@/app/studyDecks/studySections/studyCards/_lib/sweepReplacedCardImage";
import {
  parseCardKeyParams,
  parseDeckKeysParams,
  parseReorderParams,
  parseResolveComplaintParams,
  parseSaveParams,
} from "@/app/studyDecks/studySections/studyCards/studyCardSchema";
import { StudyCardModel } from "@/app/studyDecks/studySections/studyCards/StudyCardModel";
import type { StudyCardContract } from "@/app/studyDecks/studySections/studyCards/api/StudyCardContract";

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

  getCounts: {
    capability: can.studyCards.read,
    handler: async () => {
      await connectToMongoDB();
      const groups = await StudyCardModel.aggregate<{
        _id: { deckKey: string; sectionKey: string };
        cardCount: number;
      }>([{ $group: { _id: { deckKey: "$deckKey", sectionKey: "$sectionKey" }, cardCount: { $sum: 1 } } }]);
      return {
        success: true,
        payload: groups.map((group) => ({
          deckKey: group._id.deckKey,
          sectionKey: group._id.sectionKey,
          cardCount: group.cardCount,
        })),
      };
    },
  },

  save: {
    capability: can.studyCards.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { cardKey, deckKey, sectionKey, sortOrder, prompt, answer, note, tags, image } = parsed.params;

      await connectToMongoDB();

      const stored = await StudyCardModel.findOne({ cardKey }).lean();
      if (stored && stored.deckKey !== deckKey) {
        throw validationError("A card stays in its deck. Make a copy in the other deck instead.");
      }
      if (stored && isSameCardContent({ stored, incoming: parsed.params })) {
        return { success: true, payload: { card: cleanMongoObject(stored), removed: [] } };
      }

      // A card must not point at nothing, and its section must be in its own deck. Checked on insert
      // and whenever the card changes section. A section exists only while its deck does, so this is
      // also the check that the deck still exists. It imports the section model, which a child does
      // not normally do: it is a read-only existence check, the same one a foreign key would make
      // (see 01_dataRequirements.md, "Layout and nesting rule").
      if (!stored || stored.sectionKey !== sectionKey) {
        const section = await StudySectionModel.findOne({ sectionKey }, { deckKey: 1 }).lean();
        if (!section) throw validationError("That section no longer exists, so the card cannot be saved there.");
        if (section.deckKey !== deckKey) {
          throw validationError("A card can only be in a section of its own deck.");
        }
      }
      if (image && !(await StoredImageModel.exists({ imageKey: image.imageKey }))) {
        throw validationError("That picture is not stored, so it cannot be put on a card.");
      }

      // `deckKey` is only written on insert, so an edit can never move the card to another deck.
      await StudyCardModel.updateOne(
        { cardKey },
        { $set: { sectionKey, sortOrder, prompt, answer, note, tags, image }, $setOnInsert: { deckKey } },
        { upsert: true },
      );

      const saved = await StudyCardModel.findOne({ cardKey }).lean();
      if (!saved) throw validationError("The card could not be saved. Try again.");

      // After the write, so this card no longer counts as showing the picture it dropped.
      const replacedImageKey = findReplacedImageKey({ stored, incoming: parsed.params });
      const removed = replacedImageKey === null ? [] : await sweepReplacedCardImage(replacedImageKey);
      return { success: true, payload: { card: cleanMongoObject(saved), removed } };
    },
  },

  reorder: {
    capability: can.studyCards.write,
    handler: async (rawParams) => {
      const parsed = parseReorderParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { sectionKey, cardKeys } = parsed.params;

      await connectToMongoDB();

      const stored = await StudyCardModel.find({ sectionKey }).lean();
      const problem = findReorderProblem({
        storedKeys: stored.map((card) => card.cardKey),
        requestedKeys: cardKeys,
      });
      if (problem) throw validationError(problem);

      // Only the cards that actually move are written, and in one request.
      const moves = keysNeedingNewPosition({
        storedPositions: new Map(stored.map((card) => [card.cardKey, card.sortOrder] as const)),
        requestedKeys: cardKeys,
      });
      if (moves.length > 0) {
        await StudyCardModel.bulkWrite(
          moves.map(({ key, position }) => ({
            updateOne: { filter: { cardKey: key, sectionKey }, update: { $set: { sortOrder: position } } },
          })),
        );
      }

      const reordered = await StudyCardModel.find({ sectionKey }).sort({ sortOrder: 1 }).lean();
      return { success: true, payload: cleanMongoArray(reordered) };
    },
  },

  getComplaints: {
    capability: can.studyCards.delete,
    handler: async () => {
      await connectToMongoDB();
      // "Open" is a complaint with no `resolvedAt`: the same rule as `isComplaintOpen`.
      const docs = await StudyCardModel.find({
        userComplaints: { $elemMatch: { resolvedAt: { $exists: false } } },
      }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  resolveComplaint: {
    capability: can.studyCards.write,
    handler: async (rawParams) => {
      const parsed = parseResolveComplaintParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { cardKey, complainedBySaId } = parsed.params;

      await connectToMongoDB();
      const resolvedBySaId = await getCurrentUserSaId();

      // One atomic write: it only matches while that learner's complaint is still open, so two
      // managers resolving at once cannot both succeed. `timestamps: false` keeps `updatedAt` as the
      // time the card's content last changed, which a complaint is not.
      const openComplaint = { complainedBySaId, resolvedAt: { $exists: false } };
      const result = await StudyCardModel.updateOne(
        { cardKey, userComplaints: { $elemMatch: openComplaint } },
        {
          $set: {
            "userComplaints.$[open].resolvedBySaId": resolvedBySaId,
            "userComplaints.$[open].resolvedAt": new Date().toISOString(),
          },
        },
        {
          arrayFilters: [{ "open.complainedBySaId": complainedBySaId, "open.resolvedAt": { $exists: false } }],
          timestamps: false,
        },
      );
      if (result.matchedCount === 0) {
        throw validationError("That complaint is already resolved, or the card no longer exists.");
      }

      const saved = await StudyCardModel.findOne({ cardKey }).lean();
      if (!saved) throw validationError("The card could not be read back. Reload and try again.");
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
