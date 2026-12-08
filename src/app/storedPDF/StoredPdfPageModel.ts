import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StoredPdfPageStoredDoc } from "@/app/storedPDF/StoredPdfTypes";

// Server only: this model holds the bytes of a page that fits one request. Each document is one page, as
// a PDF of its own. A bigger page has no `data` here: it has `partCount` above 0, and its bytes are in
// StoredPdfPagePartModel. The document is written last, so its existence means the page is complete.

const StoredPdfPageSchema = new Schema<StoredPdfPageStoredDoc>(
  {
    pdfKey: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    byteLength: { type: Number, required: true },
    partCount: { type: Number, required: true, default: 0 },
    data: { type: Buffer },
  },
  { timestamps: true },
);

// One document per page of a PDF. It also serves "pages 6 to 26 of this PDF" as a range read.
StoredPdfPageSchema.index({ pdfKey: 1, pageNumber: 1 }, { unique: true });

export const StoredPdfPageModel = createModel<StoredPdfPageStoredDoc>("StoredPdfPage", StoredPdfPageSchema);
