"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useSelector } from "react-redux";
import {
  PICTURE_PREVIEW_MAX_PAGE_WIDTH_PX,
  PICTURE_PREVIEW_WIDTH_PX,
} from "@/app/learn/admin/claude/claudeCardsConst";
import { regionPreviewLayout, type ProposedPicture } from "@/app/learn/admin/claude/_tools/pictureLogic";
import { peekCachedPageBlob } from "@/app/storedPDF/pageCache/pageCacheBytes";
import { findPageLoad } from "@/app/storedPDF/pageCache/pageCacheLogic";
import { pageCacheSelect } from "@/app/storedPDF/pageCache/pageCacheSelect";
import { useStoredPdfPages } from "@/app/storedPDF/pageCache/useStoredPdfPages";
import type { PdfPageDimensions } from "@/app/storedPDF/StoredPdfTypes";

// PDF.js cannot load on the server, so the canvas is loaded in the browser only.
const StoredPdfPageCanvas = dynamic(() => import("@/app/storedPDF/_components/StoredPdfPageCanvas"), {
  ssr: false,
});

/**
 * Shows only the box Claude chose on a page, drawn from the page the browser holds: the whole page is drawn
 * wide enough that the box fills the frame, and clipped to it. Nothing is cut out or stored, so what the
 * manager sees is what the box covers, which is how a wrong box is spotted and sent back to Claude.
 *
 * It fetches its own page (the cache skips one it already has), because the pages Claude holds are read
 * by the server and the browser may not have them. Mount it with a `key` of the picture.
 */
export function PictureRegionPreview({ pdfKey, picture }: { pdfKey: string; picture: ProposedPicture }) {
  useStoredPdfPages({ pdfKey, firstPage: picture.page, lastPage: picture.page, protectedPageNumbers: [picture.page] });
  const pageLoads = useSelector(pageCacheSelect.pageLoads);
  const [pageSize, setPageSize] = useState<PdfPageDimensions | null>(null);

  const pageLoad = findPageLoad({ pageLoads, pdfKey, pageNumber: picture.page });
  if (pageLoad?.status === "failed") {
    return <p className="text-xs text-destructive">The picture's page ({picture.page}) could not be loaded.</p>;
  }
  const blob = pageLoad?.status === "loaded" ? peekCachedPageBlob({ pdfKey, pageNumber: picture.page }) : null;
  if (blob === null) {
    return <p className="text-xs text-muted-foreground">Loading the picture from page {picture.page}...</p>;
  }

  const layout = regionPreviewLayout({
    picture,
    pageSize,
    targetWidthPx: PICTURE_PREVIEW_WIDTH_PX,
    maxPageWidthPx: PICTURE_PREVIEW_MAX_PAGE_WIDTH_PX,
  });

  // Geometry only, as in `CropFrame`: the numbers come from the box, so they cannot be classes.
  return (
    <div
      className="relative max-w-full overflow-hidden rounded border border-border bg-muted"
      style={{ width: layout.frameWidthPx, height: layout.frameHeightPx > 0 ? layout.frameHeightPx : 48 }}
    >
      <div
        className={pageSize === null ? "invisible absolute" : "absolute"}
        style={{ left: layout.offsetLeftPx, top: layout.offsetTopPx }}
      >
        <StoredPdfPageCanvas
          pageRef={{ pdfKey, pageNumber: picture.page }}
          blob={blob}
          widthPx={layout.pageWidthPx}
          isPlain
          onPageSizeAction={setPageSize}
        />
      </div>
    </div>
  );
}
