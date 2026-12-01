import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import { STORED_IMAGE_MIME_TYPES } from "@/app/storedImage/storedImageConst";
import type { StoredImageStoredDoc } from "@/app/storedImage/StoredImageTypes";

// Types live in StoredImageTypes.ts, which also records that `uploadedBySaId` survives a user delete.
// Server only: this model holds the bytes.

const StoredImageSchema = new Schema<StoredImageStoredDoc>(
  {
    imageKey: { type: String, required: true, unique: true },
    mimeType: { type: String, enum: [...STORED_IMAGE_MIME_TYPES], required: true },
    widthPx: { type: Number, required: true },
    heightPx: { type: Number, required: true },
    byteLength: { type: Number, required: true },
    data: { type: Buffer, required: true },
    uploadedBySaId: { type: String, required: true },
  },
  { timestamps: true },
);

export const StoredImageModel = createModel<StoredImageStoredDoc>("StoredImage", StoredImageSchema);
