import { useAppDispatch } from "@/lib/hooks/redux";
import { storedPdfActions } from "@/app/storedPDF/storedPdfSlice";
import { startStoredPdfUpload, stopStoredPdfUpload } from "@/app/storedPDF/storedPdfUploadThunk";

/**
 * The actions that store a PDF. Actions only; the screen reads `storedPdfSelect.uploadRun`. The upload
 * runs in the store, so it carries on if the user leaves the page.
 */
export function useStoredPdfUpload() {
  const dispatch = useAppDispatch();

  /** Stores a chosen file as a new PDF. */
  function uploadPdf(file: File) {
    void dispatch(startStoredPdfUpload({ file }));
  }

  /** Continues an unfinished upload with the same file: only the pages the server lacks are sent. */
  function resumePdf({ file, pdfKey }: { file: File; pdfKey: string }) {
    void dispatch(startStoredPdfUpload({ file, resumePdfKey: pdfKey }));
  }

  function stopUpload() {
    dispatch(stopStoredPdfUpload());
  }

  function dismissUpload() {
    dispatch(storedPdfActions.uploadDismissed());
  }

  return { uploadPdf, resumePdf, stopUpload, dismissUpload };
}
