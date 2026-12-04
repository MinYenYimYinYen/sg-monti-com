import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { DeckAssignmentModel } from "@/app/studyDecks/deckAssignments/DeckAssignmentModel";
import { StudyCardModel } from "@/app/studyDecks/studySections/studyCards/StudyCardModel";
import { ReviewLogModel } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogModel";
import { buildProgressRows, recentWindowStart } from "@/app/studyDecks/studyProgress/studyProgressLogic";
import { parseDeckKeyParams } from "@/app/studyDecks/studyProgress/studyProgressSchema";
import type { ReviewAggregate } from "@/app/studyDecks/studyProgress/StudyProgressTypes";
import type { StudyProgressContract } from "@/app/studyDecks/studyProgress/api/StudyProgressContract";

// `studyProgress` is a derived module: it owns no model and joins the data modules around it. It
// may import them, and none of them may import it (see the nesting rule in 01_dataRequirements.md).

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

const handlers: HandlerMap<StudyProgressContract> = {
  getDeckProgress: {
    capability: can.studyProgress.read,
    handler: async (rawParams) => {
      const parsed = parseDeckKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { deckKey } = parsed.params;

      await connectToMongoDB();
      const now = new Date().toISOString();

      const assignments = await DeckAssignmentModel.find({ deckKey }).select("assignmentKey userName goalDate").lean();
      const assignmentKeys = assignments.map((assignment) => assignment.assignmentKey);

      // The database adds the answers up, per assignment, against the { assignmentKey, reviewedAt }
      // index. Loading the rows and counting here would grow with every answer ever given.
      const aggregates: ReviewAggregate[] =
        assignmentKeys.length === 0
          ? []
          : await ReviewLogModel.aggregate<ReviewAggregate>([
              { $match: { assignmentKey: { $in: assignmentKeys } } },
              {
                $group: {
                  _id: "$assignmentKey",
                  answerCount: { $sum: 1 },
                  knewCount: { $sum: { $cond: [{ $eq: ["$outcome", "knew"] }, 1, 0] } },
                  recentAnswerCount: { $sum: { $cond: [{ $gte: ["$reviewedAt", recentWindowStart(now)] }, 1, 0] } },
                  lastAnsweredAt: { $max: "$reviewedAt" },
                  cards: { $addToSet: "$cardKey" },
                },
              },
              {
                $project: {
                  _id: 0,
                  assignmentKey: "$_id",
                  answerCount: 1,
                  knewCount: 1,
                  recentAnswerCount: 1,
                  lastAnsweredAt: 1,
                  cardsSeen: { $size: "$cards" },
                },
              },
            ]);

      const cardCount = await StudyCardModel.countDocuments({ deckKey });

      return {
        success: true,
        payload: {
          deckKey,
          generatedAt: now,
          cardCount,
          rows: buildProgressRows({ assignments, aggregates, now }),
        },
      };
    },
  },
};

export const POST = createRpcHandler(handlers);
