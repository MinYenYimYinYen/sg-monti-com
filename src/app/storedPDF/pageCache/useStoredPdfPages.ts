import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { loadStoredPdfPages, reloadStoredPdfPage } from "@/app/storedPDF/pageCache/loadStoredPdfPagesThunk";

/**
 * Makes sure the pages of a range are loaded, and returns the action that fetches one page again.
 * Actions only: a screen reads `pageCacheSelect.pageLoads`, and the bytes come from the cache, never
 * from this hook. `protectedPageNumbers` are the pages on screen, which are never dropped to make room.
 * Call it from a component inside the `storedPdf.read` gate.
 *
 * The range is passed as numbers, and `protectedPageNumbers` as a key string, so the effect re-runs
 * only when the range really changes.
 */
export function useStoredPdfPages({
  pdfKey,
  firstPage,
  lastPage,
  protectedPageNumbers,
}: {
  pdfKey: string;
  firstPage: number;
  lastPage: number;
  protectedPageNumbers: number[];
}) {
  const dispatch = useAppDispatch();
  const protectedKey = protectedPageNumbers.join(",");

  useEffect(() => {
    const protectedFromKey = protectedKey === "" ? [] : protectedKey.split(",").map(Number);
    void dispatch(loadStoredPdfPages({ pdfKey, firstPage, lastPage, protectedPageNumbers: protectedFromKey }));
  }, [dispatch, pdfKey, firstPage, lastPage, protectedKey]);

  function reloadPage(pageNumber: number) {
    void dispatch(reloadStoredPdfPage({ pdfKey, pageNumber }));
  }

  return { reloadPage };
}
