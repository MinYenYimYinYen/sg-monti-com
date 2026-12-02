import type { AppThunk } from "@/store";
import { AppError } from "@/lib/errors/AppError";
import { handleError } from "@/lib/errors/errorHandler";
import { openPdfForSplitting, type PdfPageSplitter } from "@/app/storedPDF/_lib/pdfPageSplitter";
import { sendMissingPages } from "@/app/storedPDF/_lib/sendMissingPages";
import { beginStoredPdf, completeStoredPdf, getStoredPdfPageNumbers } from "@/app/storedPDF/storedPdfClient";
import { findMissingPages, findPageCountProblem, findResumeProblem, isUploadBusy } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { storedPdfActions } from "@/app/storedPDF/storedPdfSlice";

// A plain thunk rather than `createStandardThunk`, for the reasons in storedPdfClient.ts, and because
// an upload of a large file takes minutes and must carry on if the user navigates away. Progress lives
// in the store (`uploadRun`), so a screen that mounts mid-run shows it. The file and the pages in
// flight stay inside the running thunk only and are dropped after each request, so a page reload ends
// a run. The PDF then stays `uploading`, and choosing the same file again sends only what is missing.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

async function openChosenFile(file: File): Promise<PdfPageSplitter> {
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    throw validationError("Choose a PDF file.");
  }
  const splitter = await openPdfForSplitting(await file.arrayBuffer());
  const pageCountProblem = findPageCountProblem(splitter.pageCount);
  if (pageCountProblem !== null) throw validationError(pageCountProblem);
  return splitter;
}

/**
 * Stores a PDF the user chose: one page at a time, in requests that fit the platform limit, then marks
 * it complete. With `resumePdfKey` it continues an unfinished upload of the same file, sending only the
 * pages the server does not have. One upload runs at a time.
 */
export const startStoredPdfUpload =
  ({ file, resumePdfKey }: { file: File; resumePdfKey?: string }): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    if (isUploadBusy(storedPdfSelect.uploadRun(getState()).status)) return;
    dispatch(storedPdfActions.uploadStarted({ fileName: file.name }));
    const getRunStatus = () => storedPdfSelect.uploadRun(getState()).status;

    try {
      const splitter = await openChosenFile(file);

      if (resumePdfKey !== undefined) {
        const resumeProblem = findResumeProblem({
          doc: storedPdfSelect.docByKey(getState()).get(resumePdfKey),
          fileName: file.name,
          pageCount: splitter.pageCount,
        });
        // Thrown on purpose: the catch below ends the run with this message.
        if (resumeProblem !== null) throw validationError(resumeProblem);
      }

      const pdfKey = resumePdfKey ?? crypto.randomUUID();
      const started = await beginStoredPdf({ pdfKey, fileName: file.name, pageCount: splitter.pageCount });
      dispatch(storedPdfActions.docSaved(started));

      const storedPageNumbers = await getStoredPdfPageNumbers(pdfKey);
      const missingPages = findMissingPages({ pageCount: splitter.pageCount, storedPageNumbers });
      dispatch(
        storedPdfActions.uploadPlanned({
          pdfKey,
          pageCount: splitter.pageCount,
          pagesStored: splitter.pageCount - missingPages.length,
        }),
      );

      const reachedEnd = await sendMissingPages({ dispatch, getRunStatus, pdfKey, splitter, missingPages });
      if (!reachedEnd) {
        dispatch(
          storedPdfActions.uploadEnded({
            status: "stopped",
            message: "Stopped. Choose the same file again to continue from where it left off.",
          }),
        );
        return;
      }

      dispatch(storedPdfActions.docSaved(await completeStoredPdf(pdfKey)));
      dispatch(storedPdfActions.uploadEnded({ status: "finished", message: `${file.name} is stored.` }));
    } catch (e) {
      const message = handleError(e).message;
      dispatch(
        storedPdfActions.uploadEnded({
          status: "failed",
          message: `${message} Choose the same file again to continue from where it left off.`,
        }),
      );
    }
  };

/** Asks the running upload to stop after the request in flight. Nothing is lost: it can be resumed. */
export const stopStoredPdfUpload = (): AppThunk => (dispatch) => {
  dispatch(storedPdfActions.uploadStopRequested());
};
