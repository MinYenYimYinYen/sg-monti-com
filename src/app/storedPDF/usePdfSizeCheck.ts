import { useEffect, useRef, useState } from "react";
import { openPdfForSplitting } from "@/app/storedPDF/_lib/pdfPageSplitter";
import { yieldToBrowser } from "@/app/storedPDF/_lib/yieldToBrowser";
import { PDF_MAX_PAGE_BYTES, PDF_SIZE_CHECK_PROGRESS_EVERY } from "@/app/storedPDF/storedPdfConst";
import { findPageCountProblem, summarizePageSizes } from "@/app/storedPDF/storedPdfLogic";
import type { PdfSizeCheckState } from "@/app/storedPDF/StoredPdfTypes";

/**
 * Cuts a chosen PDF into one-page pieces, measures each one and drops it, and reports what storing
 * them would cost. Nothing is stored or sent, so it needs no Redux: the progress is local to the
 * screen. Starting a new check, cancelling, or leaving the page ends a run in progress.
 */
export function usePdfSizeCheck() {
  const [state, setState] = useState<PdfSizeCheckState>({ phase: "idle" });
  const runNumberRef = useRef(0);

  useEffect(() => {
    // The same counter, under another name, so the cleanup reads as what it is: ending any run.
    const runNumber = runNumberRef;
    return () => {
      runNumber.current += 1;
    };
  }, []);

  async function start(file: File) {
    runNumberRef.current += 1;
    const thisRun = runNumberRef.current;
    const isCurrent = () => runNumberRef.current === thisRun;

    setState({ phase: "reading", fileName: file.name });
    try {
      const fileBytes = await file.arrayBuffer();
      if (!isCurrent()) return;
      const splitter = await openPdfForSplitting(fileBytes);
      if (!isCurrent()) return;

      const pageCountProblem = findPageCountProblem(splitter.pageCount);
      if (pageCountProblem !== null) {
        setState({ phase: "failed", message: pageCountProblem });
        return;
      }

      const startedAt = performance.now();
      const pageByteLengths: number[] = [];
      for (let pageNumber = 1; pageNumber <= splitter.pageCount; pageNumber++) {
        const pieceBytes = await splitter.cutPage(pageNumber);
        pageByteLengths.push(pieceBytes.length);

        if (pageNumber % PDF_SIZE_CHECK_PROGRESS_EVERY === 0) {
          setState({
            phase: "measuring",
            fileName: file.name,
            pagesMeasured: pageNumber,
            pageCount: splitter.pageCount,
          });
        }
        await yieldToBrowser();
        if (!isCurrent()) return;
      }

      setState({
        phase: "done",
        report: summarizePageSizes({
          fileName: file.name,
          originalBytes: file.size,
          pageByteLengths,
          pageByteLimit: PDF_MAX_PAGE_BYTES,
          durationMs: performance.now() - startedAt,
        }),
      });
    } catch (e) {
      if (isCurrent()) {
        setState({ phase: "failed", message: e instanceof Error ? e.message : "This PDF could not be checked." });
      }
    }
  }

  function cancel() {
    runNumberRef.current += 1;
    setState({ phase: "idle" });
  }

  return { state, start, cancel };
}
