"use client";

import { useState, type ReactNode } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { StoredPdfPageView } from "@/app/storedPDF/_components/StoredPdfPageView";
import { PDF_PAGE_PREFETCH_COUNT } from "@/app/storedPDF/storedPdfConst";
import { findRangeProblem } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfPages } from "@/app/storedPDF/pageCache/useStoredPdfPages";
import type { PdfPageDimensions } from "@/app/storedPDF/StoredPdfTypes";

type StoredPdfProps = {
  pdfKey: string;
  firstPage: number;
  lastPage: number;
  /** Told the size of the page on show once it is read, for whatever is measured against the page. */
  onPageSizeAction?: (dimensions: PdfPageDimensions) => void;
  /** Drawn over the page on show, in the page's own box. */
  overlay?: ReactNode;
};

/**
 * A range of pages of a stored PDF, one page on screen at a time, with Previous, Next and a page
 * field inside the range. The state is the three props, `pdfKey`, `firstPage` and `lastPage`; the
 * page on show is local to this component. The metadata must be loaded (`useStoredPdfs`), because
 * the page count decides whether the range exists. Until then nothing is rendered.
 *
 * The pages are fetched into the page cache (pageCache/) and drawn from there. The page on show and
 * the next few are requested, so Next is quick, and a page that has been shown stays until the cache
 * needs room. Mount it with a `key` of its range, so a different range starts at its first page.
 */
export function StoredPdf({ pdfKey, firstPage, lastPage, onPageSizeAction, overlay }: StoredPdfProps) {
  const doc = useSelector(storedPdfSelect.docByKey).get(pdfKey);
  const [pageNumber, setPageNumber] = useState(firstPage);
  const [pageText, setPageText] = useState(String(firstPage));

  // The page on show is protected from being dropped, and the pages ahead of it are fetched.
  const lastPageToFetch = Math.min(lastPage, pageNumber + PDF_PAGE_PREFETCH_COUNT);
  const { reloadPage } = useStoredPdfPages({
    pdfKey,
    firstPage: pageNumber,
    lastPage: lastPageToFetch,
    protectedPageNumbers: [pageNumber],
  });

  if (!doc) return null;

  const problem =
    doc.status !== "complete"
      ? "This PDF is not fully uploaded yet."
      : findRangeProblem({ firstPage, lastPage, pageCount: doc.pageCount });
  if (problem !== null) {
    return <div className="rounded-md border border-border bg-card p-3 text-sm text-muted-foreground">{problem}</div>;
  }

  function showPage(next: number) {
    const clamped = Math.min(lastPage, Math.max(firstPage, next));
    setPageNumber(clamped);
    setPageText(String(clamped));
  }

  const typedPage = Number(pageText);
  const typedPageIsInRange = Number.isInteger(typedPage) && typedPage >= firstPage && typedPage <= lastPage;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" variant="outline" disabled={pageNumber <= firstPage} onClick={() => showPage(pageNumber - 1)}>
          Previous
        </Button>
        <label className="flex items-center gap-2 text-sm">
          Page
          <Input
            type="number"
            min={firstPage}
            max={lastPage}
            value={pageText}
            onChange={(event) => setPageText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && typedPageIsInRange) showPage(typedPage);
            }}
            className="w-24"
          />
        </label>
        <span className="text-sm text-muted-foreground">
          of pages {firstPage} to {lastPage}
        </span>
        <Button size="sm" variant="outline" disabled={!typedPageIsInRange || typedPage === pageNumber} onClick={() => showPage(typedPage)}>
          Go
        </Button>
        <Button size="sm" variant="outline" disabled={pageNumber >= lastPage} onClick={() => showPage(pageNumber + 1)}>
          Next
        </Button>
      </div>
      <div className="overflow-x-auto">
        <StoredPdfPageView
          pdfKey={pdfKey}
          pageNumber={pageNumber}
          onReloadAction={reloadPage}
          onPageSizeAction={onPageSizeAction}
          overlay={overlay}
        />
      </div>
    </div>
  );
}
