import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import type { StoredPdfPartStoredDoc } from "@/app/storedPDF/StoredPdfTypes";

// Server only: the bytes of a page too big for one request, one document per part. A part is written
// over until its page is committed, because a resumed upload cuts the page again and the new cut is not
// guaranteed to be byte for byte the old one. Parts of a page that was never committed are left behind
// and go when the PDF is deleted.

const StoredPdfPagePartSchema = new Schema<StoredPdfPartStoredDoc>(
  {
    pdfKey: { type: String, required: true },
    pageNumber: { type: Number, required: true },
    partNumber: { type: Number, required: true },
    byteLength: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

StoredPdfPagePartSchema.index({ pdfKey: 1, pageNumber: 1, partNumber: 1 }, { unique: true });

export const StoredPdfPagePartModel = createModel<StoredPdfPartStoredDoc>("StoredPdfPagePart", StoredPdfPagePartSchema);
