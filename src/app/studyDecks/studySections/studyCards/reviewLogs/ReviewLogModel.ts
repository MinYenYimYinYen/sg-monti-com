import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import { REVIEW_OUTCOMES } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogConst";
import type { ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

// Types live in ReviewLogTypes.ts, which also records why there is no stored schedule.
// The old `study` module's model of the same purpose is named ReviewLog_DEP, so this name is free.

const ReviewLogSchema = new Schema<ReviewLogDoc>(
  {
    reviewKey: { type: String, required: true, unique: true },
    assignmentKey: { type: String, required: true },
    userName: { type: String, required: true },
    cardKey: { type: String, required: true },
    deckKey: { type: String, required: true },
    outcome: { type: String, enum: [...REVIEW_OUTCOMES], required: true },
    // An ISO instant as a string like every other date. It is the row's own time, so no timestamps.
    reviewedAt: { type: String, required: true },
  },
  { timestamps: false },
);

// A student's whole history on one assignment, in order: the input to the derived schedule.
ReviewLogSchema.index({ assignmentKey: 1, reviewedAt: 1 });
// The cascade from a deleted card.
ReviewLogSchema.index({ cardKey: 1 });
// Deleting a user's records.
ReviewLogSchema.index({ userName: 1 });

export const ReviewLogModel = createModel<ReviewLogDoc>("ReviewLog", ReviewLogSchema);
