import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

// Types live in DeckAssignmentTypes.ts, which also records which fields survive a user delete.

const DeckAssignmentSchema = new Schema<DeckAssignmentDoc>(
  {
    assignmentKey: { type: String, required: true, unique: true },
    userName: { type: String, required: true },
    deckKey: { type: String, required: true, index: true },
    assignedBySaId: { type: String, required: true },
    goalDate: { type: String, default: null },
  },
  { timestamps: true },
);

// Deliberately not unique: a user may be assigned the same deck again later for a fresh start.
// The `save` op keeps it to one live assignment. This index serves that check and a user's own list.
DeckAssignmentSchema.index({ userName: 1, deckKey: 1 });

export const DeckAssignmentModel = createModel<DeckAssignmentDoc>("DeckAssignment", DeckAssignmentSchema);
