import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// Types live in StudyCardTypes.ts. The old `study` module's card model is named StudyCard_DEP, so
// this name is free.

const CardImageCropSchema = new Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
  },
  { _id: false },
);

const CardImageSchema = new Schema(
  {
    imageKey: { type: String, required: true },
    crop: { type: CardImageCropSchema, default: null },
  },
  { _id: false },
);

// No default on the resolved fields: "open" means `resolvedAt` is absent, and the queries rely on it.
const UserComplaintSchema = new Schema(
  {
    complainedBySaId: { type: String, required: true },
    issue: { type: String, required: true },
    createdAt: { type: String, required: true },
    resolvedBySaId: { type: String },
    resolvedAt: { type: String },
  },
  { _id: false },
);

const StudyCardSchema = new Schema<StudyCardDoc>(
  {
    cardKey: { type: String, required: true, unique: true },
    deckKey: { type: String, required: true, index: true },
    sectionKey: { type: String, required: true, index: true },
    sortOrder: { type: Number, required: true },
    prompt: { type: String, required: true },
    // Mixed: three differently shaped variants do not map onto one Mongoose schema. Nothing inside
    // is validated here; `parseCardAnswer` (studyCardSchema.ts) is the only gate.
    answer: { type: Schema.Types.Mixed, required: true },
    note: { type: String, default: "" },
    tags: { type: [String], default: [] },
    image: { type: CardImageSchema, default: null },
    userComplaints: { type: [UserComplaintSchema], default: [] },
  },
  { timestamps: true },
);

// Finds the cards that use a picture, both to block deleting a picture in use and to tell whether
// a picture is still used after one of its cards is deleted.
StudyCardSchema.index({ "image.imageKey": 1 });

export const StudyCardModel = createModel<StudyCardDoc>("StudyCard", StudyCardSchema);
