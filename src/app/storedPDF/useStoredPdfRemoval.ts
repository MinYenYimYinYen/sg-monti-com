import { useAppDispatch } from "@/lib/hooks/redux";
import { forgetStoredPdfPages } from "@/app/storedPDF/pageCache/loadStoredPdfPagesThunk";
import { storedPdfActions } from "@/app/storedPDF/storedPdfSlice";

/**
 * The steps of deleting a PDF: start (the server works out what it would affect), then confirm or
 * cancel. Actions only; the dialog reads `storedPdfSelect.removalReview`. The delete itself is
 * checked again on the server, so a stale warning cannot let one through.
 */
export function useStoredPdfRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(pdfKey: string) {
    dispatch(storedPdfActions.removalStarted(pdfKey));
    dispatch(
      storedPdfActions.assessRemoveStoredPdf({
        params: { pdfKey },
        // A fresh answer every time: what uses a PDF can change between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(storedPdfActions.removalCancelled());
  }

  async function confirmRemoval(pdfKey: string) {
    await dispatch(
      storedPdfActions.removeStoredPdf({
        params: { pdfKey },
        config: { force: true, loadingMsg: "Deleting PDF...", successMsg: "PDF deleted." },
      }),
    );
    // The store drops the PDF's pages itself (pageCacheSlice). The cached bytes are outside the store,
    // so they are dropped here. Harmless when the delete was refused: it only forgets a cache that
    // refills on the next view.
    dispatch(forgetStoredPdfPages(pdfKey));
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
