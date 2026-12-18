import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { findReorderProblem, keysNeedingNewPosition } from "@/lib/primatives/typeUtils/reorderKeys";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDecks/deletion/studyDeletionRegistry";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { isSameSectionContent } from "@/app/studyDecks/studySections/studySectionLogic";
import {
  parseDeckKeysParams,
  parseReorderParams,
  parseSaveParams,
  parseSectionKeyParams,
} from "@/app/studyDecks/studySections/studySectionSchema";
import { StudySectionModel } from "@/app/studyDecks/studySections/StudySectionModel";
import type { StudySectionContract } from "@/app/studyDecks/studySections/api/StudySectionContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StudySectionContract> = {
  getByDeck: {
    capability: can.studyDecks.read,
    handler: async (rawParams) => {
      const parsed = parseDeckKeysParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const docs = await StudySectionModel.find({ deckKey: { $in: parsed.params.deckKeys } })
        .sort({ deckKey: 1, sortOrder: 1 })
        .lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.studyDecks.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { sectionKey, deckKey, title, sortOrder } = parsed.params;

      await connectToMongoDB();

      const stored = await StudySectionModel.findOne({ sectionKey }).lean();
      if (stored && stored.deckKey !== deckKey) {
        throw validationError("A section stays in its deck. Make a new section in the other deck instead.");
      }
      if (stored && isSameSectionContent({ stored, incoming: parsed.params })) {
        return { success: true, payload: cleanMongoObject(stored) };
      }

      // A section must not point at nothing. The deck is checked only on insert, because deleting a
      // deck deletes its sections. A read-only existence check, the same one a foreign key would make
      // (see 01_dataRequirements.md, "Layout and nesting rule").
      if (!stored && !(await StudyDeckModel.exists({ deckKey }))) {
        throw validationError("That deck no longer exists, so the section cannot be saved.");
      }

      // `deckKey` is only written on insert, so an edit can never move the section.
      await StudySectionModel.updateOne(
        { sectionKey },
        { $set: { title, sortOrder }, $setOnInsert: { deckKey } },
        { upsert: true },
      );

      const saved = await StudySectionModel.findOne({ sectionKey }).lean();
      if (!saved) throw validationError("The section could not be saved. Try again.");
      return { success: true, payload: cleanMongoObject(saved) };
    },
  },

  reorder: {
    capability: can.studyDecks.write,
    handler: async (rawParams) => {
      const parsed = parseReorderParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { deckKey, sectionKeys } = parsed.params;

      await connectToMongoDB();

      const stored = await StudySectionModel.find({ deckKey }).lean();
      const problem = findReorderProblem({
        storedKeys: stored.map((section) => section.sectionKey),
        requestedKeys: sectionKeys,
      });
      if (problem) throw validationError(problem);

      // Only the sections that actually move are written, and in one request.
      const moves = keysNeedingNewPosition({
        storedPositions: new Map(stored.map((section) => [section.sectionKey, section.sortOrder] as const)),
        requestedKeys: sectionKeys,
      });
      if (moves.length > 0) {
        await StudySectionModel.bulkWrite(
          moves.map(({ key, position }) => ({
            updateOne: { filter: { sectionKey: key, deckKey }, update: { $set: { sortOrder: position } } },
          })),
        );
      }

      const reordered = await StudySectionModel.find({ deckKey }).sort({ sortOrder: 1 }).lean();
      return { success: true, payload: cleanMongoArray(reordered) };
    },
  },

  assessRemove: {
    capability: can.studyDecks.delete,
    handler: async (rawParams) => {
      const parsed = parseSectionKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({ entity: "studySection", keys: [parsed.params.sectionKey] });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.studyDecks.delete,
    handler: async (rawParams) => {
      const parsed = parseSectionKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "studySection", keys: [parsed.params.sectionKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);
