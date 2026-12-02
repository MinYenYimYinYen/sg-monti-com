import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StoredPdfPageStoredDoc } from "@/app/storedPDF/StoredPdfTypes";

// Server only: this model holds the bytes. Each document is one page, as a PDF of its own.

const StoredPdfPageSchema = new Schema<StoredPdfPageStoredDoc>(
  {
    pdfKey: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    byteLength: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

// One document per page of a PDF. It also serves "pages 6 to 26 of this PDF" as a range read.
StoredPdfPageSchema.index({ pdfKey: 1, pageNumber: 1 }, { unique: true });

export const StoredPdfPageModel = createModel<StoredPdfPageStoredDoc>("StoredPdfPage", StoredPdfPageSchema);
