import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StoredPdfDoc } from "@/app/storedPDF/StoredPdfTypes";

// Types live in StoredPdfTypes.ts, which also records that `uploadedBySaId` survives a user delete.
// This model is metadata only. The bytes are in StoredPdfPageModel, one document per page.

const StoredPdfSchema = new Schema<StoredPdfDoc>(
  {
    pdfKey: { type: String, required: true, unique: true },
    fileName: { type: String, required: true },
    pageCount: { type: Number, required: true },
    byteLength: { type: Number, required: true, default: 0 },
    status: { type: String, enum: ["uploading", "complete"], required: true },
    uploadedBySaId: { type: String, required: true },
  },
  { timestamps: true },
);

export const StoredPdfModel = createModel<StoredPdfDoc>("StoredPdf", StoredPdfSchema);
