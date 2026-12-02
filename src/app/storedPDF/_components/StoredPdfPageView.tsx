"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { PDF_PAGE_DISPLAY_WIDTH_PX } from "@/app/storedPDF/storedPdfConst";
import { peekCachedPageBlob } from "@/app/storedPDF/pageCache/pageCacheBytes";
import { findPageLoad } from "@/app/storedPDF/pageCache/pageCacheLogic";
import { pageCacheSelect } from "@/app/storedPDF/pageCache/pageCacheSelect";
import type { PdfPageDimensions } from "@/app/storedPDF/StoredPdfTypes";

// PDF.js cannot load on the server, so the canvas is loaded in the browser only.
const StoredPdfPageCanvas = dynamic(() => import("@/app/storedPDF/_components/StoredPdfPageCanvas"), {
  ssr: false,
  loading: () => <p className="text-sm text-muted-foreground">Loading the viewer...</p>,
});

type StoredPdfPageViewProps = {
  pdfKey: string;
  pageNumber: number;
  /** Asks for the page to be fetched again, for a failed page or one the cache no longer holds. */
  onReloadAction: (pageNumber: number) => void;
  onPageSizeAction?: (dimensions: PdfPageDimensions) => void;
  overlay?: ReactNode;
};

/**
 * One stored page, shown from what the page cache holds. It follows the store's record of the page:
 * loading, failed with a way to try again, or loaded and drawn. The pages must be requested by
 * `useStoredPdfPages`, which this component does not do itself.
 */
export function StoredPdfPageView({ pdfKey, pageNumber, onReloadAction, onPageSizeAction, overlay }: StoredPdfPageViewProps) {
  const pageLoads = useSelector(pageCacheSelect.pageLoads);
  const pageLoad = findPageLoad({ pageLoads, pdfKey, pageNumber });
  const blob = pageLoad?.status === "loaded" ? peekCachedPageBlob({ pdfKey, pageNumber }) : null;

  if (pageLoad?.status === "failed") {
    return (
      <div className="flex flex-col items-start gap-2 rounded-md border border-border bg-card p-3 text-sm" style={{ width: PDF_PAGE_DISPLAY_WIDTH_PX }}>
        <span className="text-destructive">
          Page {pageNumber} could not be loaded{pageLoad.failureMessage !== null ? `: ${pageLoad.failureMessage}` : "."}
        </span>
        <Button size="sm" variant="primary" onClick={() => onReloadAction(pageNumber)}>
          Try again
        </Button>
      </div>
    );
  }

  if (blob !== null) {
    return (
      <StoredPdfPageCanvas
        key={`${pdfKey}:${pageNumber}`}
        pageRef={{ pdfKey, pageNumber }}
        blob={blob}
        onPageSizeAction={onPageSizeAction}
        overlay={overlay}
      />
    );
  }

  // Never asked for, still loading, or loaded in the store but dropped from the cache (a hot reload).
  // The last two are the same to the person looking: the page is on its way.
  return (
    <div className="rounded-md border border-border bg-card p-3 text-sm text-muted-foreground" style={{ width: PDF_PAGE_DISPLAY_WIDTH_PX }}>
      <MissingPageNotice pageLoadStatus={pageLoad?.status} pageNumber={pageNumber} onReloadAction={onReloadAction} />
    </div>
  );
}

function MissingPageNotice({
  pageLoadStatus,
  pageNumber,
  onReloadAction,
}: {
  pageLoadStatus: "loading" | "loaded" | "failed" | undefined;
  pageNumber: number;
  onReloadAction: (pageNumber: number) => void;
}) {
  // `loaded` without bytes: the store and the cache disagree, so show a way to fetch it again
  // rather than a loading message that never ends.
  if (pageLoadStatus === "loaded") {
    return (
      <div className="flex flex-col items-start gap-2">
        <span>Page {pageNumber} is no longer in memory.</span>
        <Button size="sm" variant="primary" onClick={() => onReloadAction(pageNumber)}>
          Load it again
        </Button>
      </div>
    );
  }
  return <span>Loading page {pageNumber}...</span>;
}
