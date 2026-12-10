import { createRpcHandler } from "@/lib/api/createRpcHandler";
import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { can } from "@/permission/can";
import { getCurrentUserName, getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { parseSubmitComplaintParams } from "@/app/studyDecks/studySections/studyCards/studyCardSchema";
import { StudyDeckModel } from "@/app/studyDecks/StudyDeckModel";
import { StudyCardModel } from "@/app/studyDecks/studySections/studyCards/StudyCardModel";
import { StudySectionModel } from "@/app/studyDecks/studySections/StudySectionModel";
import { orderCardsForStudy } from "@/app/studyDecks/studySections/studySectionLogic";
import { DeckAssignmentModel } from "@/app/studyDecks/deckAssignments/DeckAssignmentModel";
import { ReviewLogModel } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogModel";
import { judgeStoredReview } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogLogic";
import { parseNewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogSchema";
import {
  buildMyAssignments,
  buildMyDeckProgress,
  toMyCard,
} from "@/app/studyDecks/studySession/studySessionLogic";
import { parseAssignmentKeyParams } from "@/app/studyDecks/studySession/studySessionSchema";
import type { StudySessionContract } from "@/app/studyDecks/studySession/api/StudySessionContract";
import type { MyReview } from "@/app/studyDecks/studySession/StudySessionTypes";

// `studySession` is a derived module: it owns no model, and joins the data modules around it. It may
// import them, and none of them may import it (see the nesting rule in 01_dataRequirements.md).
// Every handler here takes the caller from the session (`getCurrentUserName`) and never from the
// request, because the capability only grants the use of these handlers: the filter below is what
// keeps a student to their own data.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

function toMyReview({ reviewKey, cardKey, outcome, reviewedAt }: MyReview): MyReview {
  return { reviewKey, cardKey, outcome, reviewedAt };
}

const handlers: HandlerMap<StudySessionContract> = {
  getMyAssignments: {
    capability: can.studySession.read,
    handler: async () => {
      await connectToMongoDB();
      const userName = await getCurrentUserName();

      const assignments = await DeckAssignmentModel.find({ userName }).lean();
      const deckKeys = [...new Set(assignments.map((assignment) => assignment.deckKey))];
      const decks = await StudyDeckModel.find({ deckKey: { $in: deckKeys } }).lean();

      return {
        success: true,
        payload: buildMyAssignments({
          assignments: assignments.map((assignment) => ({
            assignmentKey: assignment.assignmentKey,
            deckKey: assignment.deckKey,
            goalDate: assignment.goalDate,
            createdAt: new Date(assignment.createdAt).toISOString(),
          })),
          decks,
        }),
      };
    },
  },

  getMyDeckCards: {
    capability: can.studySession.read,
    handler: async (rawParams) => {
      const parsed = parseAssignmentKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { assignmentKey } = parsed.params;

      await connectToMongoDB();
      const userName = await getCurrentUserName();
      const assignment = await DeckAssignmentModel.findOne({ assignmentKey, userName }, { deckKey: 1 }).lean();
      if (!assignment) throw validationError("That deck is not assigned to you.");

      // The sections are read only to put the cards in order: none of their data goes to the learner.
      const [sections, cards] = await Promise.all([
        StudySectionModel.find({ deckKey: assignment.deckKey }, { sectionKey: 1, sortOrder: 1 }).lean(),
        StudyCardModel.find({ deckKey: assignment.deckKey }).lean(),
      ]);
      return { success: true, payload: orderCardsForStudy({ sections, cards }).map(toMyCard) };
    },
  },

  getMyDeckProgress: {
    capability: can.studySession.read,
    handler: async () => {
      await connectToMongoDB();
      const userName = await getCurrentUserName();

      const assignments = await DeckAssignmentModel.find({ userName }, { assignmentKey: 1, deckKey: 1 }).lean();
      const deckKeys = [...new Set(assignments.map((assignment) => assignment.deckKey))];
      const assignmentKeys = assignments.map((assignment) => assignment.assignmentKey);

      // Card keys only, never their content: the list counts cards, and the study screen loads the content.
      const [cards, reviews] = await Promise.all([
        StudyCardModel.find({ deckKey: { $in: deckKeys } }, { cardKey: 1, deckKey: 1 }).lean(),
        ReviewLogModel.find({ userName, assignmentKey: { $in: assignmentKeys } })
          .sort({ reviewedAt: 1 })
          .lean(),
      ]);
      return { success: true, payload: buildMyDeckProgress({ assignments, cards, reviews }) };
    },
  },

  getMyReviews: {
    capability: can.studySession.read,
    handler: async (rawParams) => {
      const parsed = parseAssignmentKeyParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { assignmentKey } = parsed.params;

      await connectToMongoDB();
      const userName = await getCurrentUserName();
      if (!(await DeckAssignmentModel.exists({ assignmentKey, userName }))) {
        throw validationError("That deck is not assigned to you.");
      }

      const reviews = await ReviewLogModel.find({ assignmentKey, userName }).sort({ reviewedAt: 1 }).lean();
      return { success: true, payload: reviews.map(toMyReview) };
    },
  },

  submitReview: {
    capability: can.studySession.write,
    handler: async (rawParams) => {
      const parsed = parseNewReviewParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { reviewKey, assignmentKey, cardKey, outcome } = parsed.params;

      await connectToMongoDB();
      const userName = await getCurrentUserName();

      // A repeat comes first and is answered from what is stored, so a retry succeeds even if
      // something else has changed since (a goal date edit, say). Nothing is written for one.
      const stored = await ReviewLogModel.findOne({ reviewKey }).lean();
      const judgment = judgeStoredReview({ stored, incoming: parsed.params, userName });
      if (judgment.kind === "conflict") throw validationError("That answer key is already used for a different answer.");
      if (stored && judgment.kind === "repeat") return { success: true, payload: toMyReview(stored) };

      const assignment = await DeckAssignmentModel.findOne({ assignmentKey, userName }).lean();
      if (!assignment) throw validationError("That deck is not assigned to you.");
      const card = await StudyCardModel.findOne({ cardKey }).lean();
      if (!card || card.deckKey !== assignment.deckKey) {
        throw validationError("That card is not in this deck, so it cannot be answered.");
      }

      // Insert-only: `$setOnInsert` keeps a second arrival from changing the first.
      const reviewedAt = new Date().toISOString();
      await ReviewLogModel.updateOne(
        { reviewKey },
        { $setOnInsert: { assignmentKey, userName, cardKey, deckKey: card.deckKey, outcome, reviewedAt } },
        { upsert: true },
      );

      const saved = await ReviewLogModel.findOne({ reviewKey }).lean();
      if (!saved) throw validationError("The answer could not be saved. Try again.");
      return { success: true, payload: toMyReview(saved) };
    },
  },

  submitCardComplaint: {
    capability: can.studySession.write,
    handler: async (rawParams) => {
      const parsed = parseSubmitComplaintParams(rawParams);
      if (!parsed.ok) throw validationError(parsed.message);
      const { assignmentKey, cardKey, issue } = parsed.params;

      await connectToMongoDB();
      const userName = await getCurrentUserName();
      const assignment = await DeckAssignmentModel.findOne({ assignmentKey, userName }, { deckKey: 1 }).lean();
      if (!assignment) throw validationError("That deck is not assigned to you.");

      const complainedBySaId = await getCurrentUserSaId();

      // One atomic write: the filter only matches a card of this deck on which this learner has no
      // open complaint, so a double tap or a retry cannot add a second. `timestamps: false` keeps
      // `updatedAt` as the time the card's content last changed, which a complaint is not.
      const result = await StudyCardModel.updateOne(
        {
          cardKey,
          deckKey: assignment.deckKey,
          userComplaints: { $not: { $elemMatch: { complainedBySaId, resolvedAt: { $exists: false } } } },
        },
        { $push: { userComplaints: { complainedBySaId, issue, createdAt: new Date().toISOString() } } },
        { timestamps: false },
      );
      if (result.matchedCount > 0) return { success: true, payload: { cardKey } };

      // Nothing matched: either the card is not in this deck, or the learner already reported it.
      // Only this second read tells them apart, so the learner gets the right sentence.
      if (!(await StudyCardModel.exists({ cardKey, deckKey: assignment.deckKey }))) {
        throw validationError("That card is not in this deck, so it cannot be reported.");
      }
      throw validationError("You have already reported this card. A manager will look at it.");
    },
  },
};

export const POST = createRpcHandler(handlers);
