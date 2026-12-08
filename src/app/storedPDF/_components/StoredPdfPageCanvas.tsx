"use client";

import { useEffect, type ReactNode } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { PDF_PAGE_DISPLAY_WIDTH_PX } from "@/app/storedPDF/storedPdfConst";
import { markPageUsed } from "@/app/storedPDF/pageCache/pageCacheBytes";
import type { PdfPageRef } from "@/app/storedPDF/pageCache/pageCacheTypes";
import type { PdfPageDimensions } from "@/app/storedPDF/StoredPdfTypes";

// The worker is set in this module, because react-pdf requires it to be set where <Document> and
// <Page> are used. It comes from a CDN at the exact version of the installed PDF.js, so the two can
// never differ. pnpm keeps `pdfjs-dist` out of our own node_modules, so the usual `new URL(...)`
// import of the worker cannot resolve it. To serve it from our own origin later, add `pdfjs-dist` as
// a direct dependency at the same version and use that import instead.
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

type StoredPdfPageCanvasProps = {
  pageRef: PdfPageRef;
  /** The page's bytes, from the page cache. */
  blob: Blob;
  /** Reports the page's own size once it is read, which a box drawn on the page is measured against. */
  onPageSizeAction?: (dimensions: PdfPageDimensions) => void;
  /** What is drawn over the page, in the same box as the page. Empty for now: a later box-drawing layer goes here. */
  overlay?: ReactNode;
  /** Drawn this wide. The viewer's width when absent. */
  widthPx?: number;
  /**
   * Draws only the page: no border and no text layer. For a preview that clips the page to part of it, where
   * a border would shift the part and a text layer is wasted.
   */
  isPlain?: boolean;
};

/**
 * One stored page, drawn to a canvas in our own layout, with a text layer so its text can be selected.
 * Client only (PDF.js cannot load on the server), so import it through `next/dynamic` with `ssr: false`.
 * Each stored page is a one-page PDF, so the page drawn is always the first.
 */
export default function StoredPdfPageCanvas({
  pageRef,
  blob,
  onPageSizeAction,
  overlay,
  widthPx = PDF_PAGE_DISPLAY_WIDTH_PX,
  isPlain = false,
}: StoredPdfPageCanvasProps) {
  // Counts the page as just used, so it is the last the cache drops.
  useEffect(() => {
    markPageUsed(pageRef);
  }, [pageRef]);

  return (
    <div className={isPlain ? "relative w-fit" : "relative w-fit rounded-md border border-border bg-card"} style={{ width: widthPx }}>
      <Document
        file={blob}
        loading={<p className="p-3 text-sm text-muted-foreground">Drawing page {pageRef.pageNumber}...</p>}
        error={<p className="p-3 text-sm text-destructive">Page {pageRef.pageNumber} could not be drawn.</p>}
      >
        <Page
          pageNumber={1}
          width={widthPx}
          renderTextLayer={!isPlain}
          renderAnnotationLayer={false}
          onLoadSuccess={(page) => onPageSizeAction?.({ widthPoints: page.originalWidth, heightPoints: page.originalHeight })}
        />
      </Document>
      {overlay !== undefined && <div className="pointer-events-none absolute inset-0">{overlay}</div>}
    </div>
  );
}
