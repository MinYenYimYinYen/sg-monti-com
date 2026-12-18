import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import UserModel from "@/app/auth/_models/UserModel";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import { assessStudyDeletion, executeStudyDeletion } from "@/app/studyDecks/deletion/studyDeletionRegistry";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { grantDirectCapabilities } from "@/app/permission/userCapabilities/api/grantDirectCapabilities";
import { isSuperUserEffective } from "@/permission/PermissionTypes";
import { STUDY_LEARNER_CAPABILITIES } from "@/app/studyDecks/deckAssignments/deckAssignmentConst";
import {
  describeMissingLearnerAccess,
  isSameAssignmentContent,
  judgeDuplicateAssignments,
} from "@/app/studyDecks/deckAssignments/deckAssignmentLogic";
import { parseAssignmentKeyParams, parseSaveParams } from "@/app/studyDecks/deckAssignments/deckAssignmentSchema";
import { DeckAssignmentModel } from "@/app/studyDecks/deckAssignments/DeckAssignmentModel";
import type { DeckAssignmentContract } from "@/app/studyDecks/deckAssignments/api/DeckAssignmentContract";

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<DeckAssignmentContract> = {
  getAll: {
    capability: can.deckAssignments.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await DeckAssignmentModel.find().sort({ userName: 1, createdAt: 1 }).lean();
      return { success: true, payload: cleanMongoArray(docs) };
    },
  },

  save: {
    capability: can.deckAssignments.write,
    handler: async (rawParams) => {
      const parsed = parseSaveParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { assignmentKey, userName, deckKey, goalDate, replacesAssignmentKey } = parsed.params;

      await connectToMongoDB();

      const stored = await DeckAssignmentModel.findOne({ assignmentKey }).lean();
      if (stored) {
        if (stored.userName !== userName || stored.deckKey !== deckKey) {
          throw validationError("An assignment stays with its user and deck. Assign it again to change either.");
        }
        if (!isSameAssignmentContent({ stored, incoming: parsed.params })) {
          await DeckAssignmentModel.updateOne({ assignmentKey }, { $set: { goalDate } });
        }
        const saved = await DeckAssignmentModel.findOne({ assignmentKey }).lean();
        if (!saved) throw validationError("The assignment could not be saved. Try again.");
        return { success: true, payload: { removed: [], assignment: cleanMongoObject(saved), grantedCapabilities: [] } };
      }

      // A new assignment must not point at nothing. A deck delete removes its assignments and a
      // user delete removes theirs, so a stored one always has both.
      if (!(await StudyDeckModel.exists({ deckKey }))) {
        throw validationError("That deck no longer exists, so it cannot be assigned.");
      }
      const learner = await UserModel.findOne({ userName }).select("userName isSuperUser isKiosk").lean();
      if (!learner) {
        throw validationError("That user no longer exists, so they cannot be assigned a deck.");
      }

      // One live assignment per user and deck. The key being saved is new, so it is not among them.
      const duplicateKeys: string[] = await DeckAssignmentModel.distinct("assignmentKey", { userName, deckKey });
      const judgment = judgeDuplicateAssignments({ duplicateKeys, replacesAssignmentKey, userName });
      if (!judgment.ok) throw validationError(judgment.message);

      // A replacement deletes the old assignment and its progress, which is the `delete` verb's job
      // (`write` alone may only add and edit). Checked before anything changes.
      if (judgment.keysToReplace.length > 0) await assertCapability(can.deckAssignments.delete);

      // The learner must be able to open what they were just given. This comes before anything is
      // deleted, so a refusal (the manager does not hold what the learner lacks) changes nothing.
      // A superuser passes every check already, so granting them anything would only clutter.
      let grantedCapabilities: string[] = [];
      if (!isSuperUserEffective(learner)) {
        const granted = await grantDirectCapabilities({ userName, capabilities: STUDY_LEARNER_CAPABILITIES });
        if (!granted.ok) {
          throw new AppError({
            message: describeMissingLearnerAccess({ userName, missing: granted.missing }),
            type: "AUTH_ERROR",
            statusCode: 403,
          });
        }
        grantedCapabilities = granted.added;
      }

      // The old assignment goes first, with its progress. If the insert then fails, the user has no
      // assignment and the manager can assign again, which is better than two live ones.
      let removed: { entity: string; keys: string[] }[] = [];
      if (judgment.keysToReplace.length > 0) {
        const deletion = await executeStudyDeletion({ entity: "deckAssignment", keys: judgment.keysToReplace });
        if (!deletion.ok) throw validationError(describeBlockers(deletion.assessment));
        removed = deletion.removed;
      }

      const assignedBySaId = await getCurrentUserSaId();
      await DeckAssignmentModel.updateOne(
        { assignmentKey },
        { $set: { goalDate }, $setOnInsert: { userName, deckKey, assignedBySaId } },
        { upsert: true },
      );

      const saved = await DeckAssignmentModel.findOne({ assignmentKey }).lean();
      if (!saved) throw validationError("The assignment could not be saved. Try again.");
      return { success: true, payload: { removed, assignment: cleanMongoObject(saved), grantedCapabilities } };
    },
  },

  assessRemove: {
    capability: can.deckAssignments.delete,
    handler: async (rawParams) => {
      const parsed = parseAssignmentKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const assessment = await assessStudyDeletion({
        entity: "deckAssignment",
        keys: [parsed.params.assignmentKey],
      });
      return { success: true, payload: assessment };
    },
  },

  remove: {
    capability: can.deckAssignments.delete,
    handler: async (rawParams) => {
      const parsed = parseAssignmentKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);

      await connectToMongoDB();
      const result = await executeStudyDeletion({ entity: "deckAssignment", keys: [parsed.params.assignmentKey] });
      if (!result.ok) throw validationError(describeBlockers(result.assessment));
      return { success: true, payload: { removed: result.removed } };
    },
  },
};

export const POST = createRpcHandler(handlers);
