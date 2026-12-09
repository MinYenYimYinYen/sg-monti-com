import type { AppThunk } from "@/store";
import { AppError } from "@/lib/errors/AppError";
import { bytesToBase64 } from "@/app/storedImage/pastedImage/pastedImageLogic";
import { encodeCanvasToFit } from "@/app/storedImage/pastedImage/encodePastedImage";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { storedImageActions } from "@/app/storedImage/storedImageSlice";
import { renderPageRegion } from "@/app/storedPDF/_lib/renderPageRegion";
import { loadStoredPdfPages, reloadStoredPdfPage } from "@/app/storedPDF/pageCache/loadStoredPdfPagesThunk";
import { peekCachedPageBlob } from "@/app/storedPDF/pageCache/pageCacheBytes";
import { PICTURE_CAPTURE_MAX_SIDE_PX, PICTURE_CAPTURE_WIDTH_PX } from "@/app/learn/admin/claude/claudeCardsConst";
import { pictureCaptureSize, type ProposedPicture } from "@/app/learn/admin/claude/_tools/pictureLogic";

function failure(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * Cuts a proposed picture's box out of its PDF page and stores it as `imageKey`. Resolves true when the
 * picture is stored, and false when the store refused it, which `createStoredImage` has already toasted.
 * Throws an `AppError` for what the store never saw (the page would not load, the browser could not draw or
 * shrink it), which the approval's own catch toasts. Nothing is saved to a card either way.
 *
 * Safe to run again with the same key, as an approval retry does: a picture the client already lists is
 * skipped, and the store's insert is a no-op for a key it holds. A plain thunk, like the approval that calls it.
 */
export const storeProposedPicture =
  ({ pdfKey, picture, imageKey }: { pdfKey: string; picture: ProposedPicture; imageKey: string }): AppThunk<Promise<boolean>> =>
  async (dispatch, getState) => {
    if (storedImageSelect.docByKey(getState()).has(imageKey)) return true;

    const ref = { pdfKey, pageNumber: picture.page };
    await dispatch(
      loadStoredPdfPages({ pdfKey, firstPage: picture.page, lastPage: picture.page, protectedPageNumbers: [picture.page] }),
    );
    let blob = peekCachedPageBlob(ref);
    if (blob === null) {
      // The store can call a page loaded that the cache lost (a hot reload empties the cache), so ask again.
      await dispatch(reloadStoredPdfPage(ref));
      blob = peekCachedPageBlob(ref);
    }
    if (blob === null) throw failure(`The picture's page (PDF page ${picture.page}) could not be loaded, so the cards were not saved.`);

    const canvas = await renderPageRegion({
      blob,
      box: picture,
      sizeFor: (pageSize) =>
        pictureCaptureSize({
          picture,
          pageSize,
          targetWidthPx: PICTURE_CAPTURE_WIDTH_PX,
          maxSidePx: PICTURE_CAPTURE_MAX_SIDE_PX,
        }),
    });
    const encoded = await encodeCanvasToFit(canvas);
    if (!encoded.ok) throw failure(`The picture from PDF page ${picture.page} could not be saved. ${encoded.message}`);

    const { bytes, widthPx, heightPx } = encoded.image;
    const result = await dispatch(
      storedImageActions.createStoredImage({
        params: { imageKey, mimeType: "image/jpeg", widthPx, heightPx, dataBase64: bytesToBase64(bytes) },
        config: { force: true, showLoading: false },
      }),
    );
    return result.meta.requestStatus === "fulfilled";
  };
