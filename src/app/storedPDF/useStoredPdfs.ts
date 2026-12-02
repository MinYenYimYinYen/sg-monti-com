import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STORED_PDF_LIST_STALE_MS } from "@/app/storedPDF/storedPdfConst";
import { storedPdfActions } from "@/app/storedPDF/storedPdfSlice";

/**
 * Loads the metadata of every stored PDF, including unfinished uploads. Call it once, from the
 * component that owns the screen and sits inside the `storedPdf.read` gate. The upload actions are in
 * `useStoredPdfUpload`, so a component that only uploads does not load the list again.
 */
export function useStoredPdfs() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      storedPdfActions.getAllStoredPdfs({
        params: {},
        config: { loadingMsg: "Loading PDFs...", staleTime: STORED_PDF_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);
}
