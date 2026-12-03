import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";

// Types live in StudySectionTypes.ts. No old model is called StudySection, so this name is free.

const StudySectionSchema = new Schema<StudySectionDoc>(
  {
    sectionKey: { type: String, required: true, unique: true },
    deckKey: { type: String, required: true, index: true },
    title: { type: String, required: true },
    sortOrder: { type: Number, required: true },
  },
  { timestamps: true },
);

export const StudySectionModel = createModel<StudySectionDoc>("StudySection", StudySectionSchema);
