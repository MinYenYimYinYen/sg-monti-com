import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type {
  BeginStoredPdfParams,
  CommitStoredPdfPageParams,
  PutStoredPdfPagePartParams,
  PutStoredPdfPagesParams,
  StoredPdfDoc,
} from "@/app/storedPDF/StoredPdfTypes";

// Every op returns metadata or page numbers: no op returns page bytes.
//
// An upload is: `begin`, then `putPages` as many times as it takes, then `complete`. A page too big for
// one request goes up on its own instead: `putPagePart` for each part, then `commitPage`. An interrupted
// upload stays `uploading`, and resuming is `getStoredPages` followed by the same calls for the rest.
export interface StoredPdfContract extends ApiContract {
  /** Every PDF, including unfinished uploads, so an interrupted one stays visible. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<StoredPdfDoc[]>;
  };
  /**
   * Insert-only. A repeat with a key that exists changes nothing and returns the stored metadata,
   * unless the name or page count differ, which is refused: a key belongs to one file.
   */
  begin: {
    params: BeginStoredPdfParams;
    result: DataResponse<StoredPdfDoc>;
  };
  /** The page numbers already stored, in order. How an upload finds out what is left to send. */
  getStoredPages: {
    params: { pdfKey: string };
    result: DataResponse<number[]>;
  };
  /**
   * Stores the pages, each insert-only: a page that is already stored is left as it is, so a retry
   * is safe. The result is the page numbers this request covered. Refused once the PDF is complete.
   */
  putPages: {
    params: PutStoredPdfPagesParams;
    result: DataResponse<number[]>;
  };
  /**
   * Stores one part of a page that is too big for `putPages`. A part is written over if it is sent
   * again, because a resumed upload cuts the page afresh and the new cut may differ from the old one.
   * The page does not exist, to `getStoredPages` or a reader, until `commitPage`. The result is the
   * part number stored. Refused once the PDF is complete.
   */
  putPagePart: {
    params: PutStoredPdfPagePartParams;
    result: DataResponse<number>;
  };
  /**
   * Makes a page of its parts, once parts 1 to `partCount` are all stored and add up to `byteLength`.
   * Insert-only like `putPages`: a page that is already stored is left as it is. The result is the page
   * number.
   */
  commitPage: {
    params: CommitStoredPdfPageParams;
    result: DataResponse<number>;
  };
  /**
   * Marks the PDF complete once pages 1 to `pageCount` are all stored, and records its total size.
   * A repeat on a complete PDF returns it unchanged.
   */
  complete: {
    params: { pdfKey: string };
    result: DataResponse<StoredPdfDoc>;
  };
  /** What deleting a PDF would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: { pdfKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a PDF and all of its pages, unless something blocks it. It assesses again first. The
   * result lists the keys removed, for the slices.
   */
  remove: {
    params: { pdfKey: string };
    result: DataResponse<DeletionResult>;
  };
}
