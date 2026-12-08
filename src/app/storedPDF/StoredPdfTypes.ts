import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

export type StoredPdfStatus = "uploading" | "complete";

/**
 * What the client knows about a stored PDF: metadata only. Page bytes are never in this type, in a
 * list payload or in Redux.
 *
 * `status` is `uploading` until every page is stored, and an interrupted upload stays that way so it
 * is visible and can be resumed. `byteLength` is the sum of the stored pages (what is held in the
 * database, not the size of the original file) and is 0 until the upload completes.
 *
 * `uploadedBySaId` is authored content (src/lib/mongoose/mongo.readme.md section 4): the PDF is
 * still useful to the team without the uploader, so it is kept when the user is deleted and is not
 * in `deleteUserReferences`.
 */
export type StoredPdfDoc = CreatedUpdated & {
  pdfKey: string;
  fileName: string;
  pageCount: number;
  byteLength: number;
  status: StoredPdfStatus;
  uploadedBySaId: string;
};

/**
 * One stored page, without its bytes. Pages are numbered from 1. A page document exists only once the
 * page is completely stored, so it is also what resuming an upload counts as done.
 *
 * `byteLength` is the whole page. `partCount` is 0 for a page held in one document (`data`), and
 * otherwise the number of `StoredPdfPartDoc`s that hold it, numbered from 1.
 */
export type StoredPdfPageDoc = CreatedUpdated & {
  pdfKey: string;
  pageNumber: number;
  byteLength: number;
  partCount: number;
};

/**
 * The stored page: a one-page PDF of its own, in `data` when `partCount` is 0 and in its parts
 * otherwise. Server only: imported by the model and the routes, never by a client file.
 */
export type StoredPdfPageStoredDoc = StoredPdfPageDoc & {
  data?: Buffer;
};

/** One part of a page too big for one request. Not a page until `commitPage` writes the page's document. */
export type StoredPdfPartDoc = CreatedUpdated & {
  pdfKey: string;
  pageNumber: number;
  partNumber: number;
  byteLength: number;
};

/** The stored part, with its bytes. Server only, like `StoredPdfPageStoredDoc`. */
export type StoredPdfPartStoredDoc = StoredPdfPartDoc & {
  data: Buffer;
};

export type BeginStoredPdfParams = {
  pdfKey: string;
  fileName: string;
  pageCount: number;
};

export type StoredPdfPageUpload = {
  pageNumber: number;
  dataBase64: string;
};

export type PutStoredPdfPagesParams = {
  pdfKey: string;
  pages: StoredPdfPageUpload[];
};

export type PutStoredPdfPagePartParams = {
  pdfKey: string;
  pageNumber: number;
  partNumber: number;
  dataBase64: string;
};

export type CommitStoredPdfPageParams = {
  pdfKey: string;
  pageNumber: number;
  partCount: number;
  /** The whole page's size, which the stored parts must add up to. */
  byteLength: number;
};

/**
 * The size of a page as the PDF defines it, in PDF points (1/72 inch). A box drawn on a page is kept
 * as fractions (0 to 1) of this, the same convention as a card's image crop, so it survives zooming.
 */
export type PdfPageDimensions = {
  widthPoints: number;
  heightPoints: number;
};

/** One page of a PDF, by its 1-based number. */
export type PdfPageSize = {
  pageNumber: number;
  byteLength: number;
};

/**
 * What cutting a PDF into one-page PDFs would cost. A page cut out with pdf-lib carries its own copy
 * of every font and image it uses, so the pieces can add up to more than the original.
 */
export type PdfSizeReport = {
  fileName: string;
  pageCount: number;
  originalBytes: number;
  /** The sum of every one-page piece: what would be stored. */
  piecesBytes: number;
  /** `piecesBytes` divided by `originalBytes`. 1 means no growth. */
  growthRatio: number;
  largestPage: PdfPageSize | null;
  /** Pages over `PDF_MAX_PAGE_BYTES`. Any of these means the PDF cannot be stored as it is. */
  oversizedPages: PdfPageSize[];
  durationMs: number;
};

/** Where a size check stands. Local to the screen: nothing here is stored or sent. */
export type PdfSizeCheckState =
  | { phase: "idle" }
  | { phase: "reading"; fileName: string }
  | { phase: "measuring"; fileName: string; pagesMeasured: number; pageCount: number }
  | { phase: "done"; report: PdfSizeReport }
  | { phase: "failed"; message: string };

export type StoredPdfUploadStatus =
  | "idle"
  | "preparing"
  | "uploading"
  | "stopping"
  | "finished"
  | "stopped"
  | "failed";

/**
 * Where the one upload that may run at a time stands. It holds progress only: the bytes of the
 * pages in flight live inside the running thunk and are dropped after each request.
 */
export type StoredPdfUploadRun = {
  status: StoredPdfUploadStatus;
  fileName: string;
  pdfKey: string | null;
  pageCount: number;
  pagesStored: number;
  /** The outcome in words once the run has ended, otherwise null. */
  message: string | null;
};
