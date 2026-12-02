import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import { STUDY_DECK_STATUSES } from "@/app/studyDecks/studyDeckConst";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";

// Types live in StudyDeckTypes.ts, which also records that `createdBySaId` survives a user delete.
// The old `study` module's model of the same purpose is named StudyDeck_DEP, so this name is free.

const StudyDeckSchema = new Schema<StudyDeckDoc>(
  {
    deckKey: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, default: "" },
    status: { type: String, enum: [...STUDY_DECK_STATUSES], required: true, default: "draft" },
    createdBySaId: { type: String, required: true },
  },
  { timestamps: true },
);

export const StudyDeckModel = createModel<StudyDeckDoc>("StudyDeck", StudyDeckSchema);
