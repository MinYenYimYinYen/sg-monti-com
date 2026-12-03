import { useAppDispatch } from "@/lib/hooks/redux";
import { useStoreImage } from "@/app/storedImage/useStoredImages";
import type { QueuedImage } from "@/app/storedImage/pastedImage/PastedImageTypes";
import { encodePastedFile } from "@/app/storedImage/pastedImage/encodePastedImage";
import {
  forgetAllPastedImages,
  forgetPastedImage,
  getPastedImageBytes,
  rememberPastedImage,
} from "@/app/storedImage/pastedImage/pastedImageBytes";
import { bytesToBase64, checkImageSource, findClipboardImageType } from "@/app/storedImage/pastedImage/pastedImageLogic";
import { pastedImageActions } from "@/app/storedImage/pastedImage/pastedImageSlice";

/**
 * Actions for the queue of pasted pictures. Nothing is stored until `storeImage` or `storeAll` is
 * called. It has no listener, so any number of components may use it; the paste listener is
 * `usePasteCapture`. Read the queue with `useSelector(pastedImageSelect.queuedImages)`.
 * It loads nothing (it uses `useStoreImage`), so it needs only `storedImage.write`; a screen that
 * shows pictures loads their metadata itself with `useStoredImages`.
 */
export function usePastedImage() {
  const dispatch = useAppDispatch();
  const { storeImage } = useStoreImage();

  /**
   * Decodes and shrinks a pasted or chosen file, then adds it to the queue. Returns the key the
   * picture will be stored under, or null when it could not be queued (the reason is in
   * `pastedImageSelect.problem`).
   */
  async function queueFile(file: File): Promise<string | null> {
    const sourceProblem = checkImageSource({ type: file.type, size: file.size });
    if (sourceProblem !== null) {
      dispatch(pastedImageActions.problemReported(sourceProblem));
      return null;
    }

    dispatch(pastedImageActions.encodingStarted());
    try {
      const squeezed = await encodePastedFile(file);
      if (!squeezed.ok) {
        dispatch(pastedImageActions.problemReported(squeezed.message));
        return null;
      }
      const { bytes, widthPx, heightPx } = squeezed.image;
      const imageKey = crypto.randomUUID();
      const previewUrl = rememberPastedImage({ imageKey, bytes });
      dispatch(
        pastedImageActions.imageQueued({
          imageKey,
          previewUrl,
          mimeType: "image/jpeg",
          widthPx,
          heightPx,
          byteLength: bytes.length,
          status: "queued",
          failureMessage: null,
        }),
      );
      return imageKey;
    } catch (e) {
      dispatch(
        pastedImageActions.problemReported(e instanceof Error ? e.message : "The picture could not be prepared."),
      );
      return null;
    } finally {
      dispatch(pastedImageActions.encodingFinished());
    }
  }

  /**
   * Reads the clipboard on a click and queues the first picture on it, for a button that takes the
   * place of a Ctrl+V listener. Returns the picture's key, or null with the reason in
   * `pastedImageSelect.problem`: no picture there, a browser that cannot read the clipboard, or the
   * user refusing the browser's permission prompt.
   */
  async function queueFromClipboard(): Promise<string | null> {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      dispatch(
        pastedImageActions.problemReported("This browser cannot read a picture from the clipboard. Choose a file instead."),
      );
      return null;
    }
    try {
      const clipboardItems = await navigator.clipboard.read();
      const found = findClipboardImageType(clipboardItems);
      if (found === null) {
        dispatch(pastedImageActions.problemReported("There is no picture on the clipboard."));
        return null;
      }
      const blob = await clipboardItems[found.itemIndex].getType(found.type);
      return await queueFile(new File([blob], "clipboard-picture", { type: found.type }));
    } catch (e) {
      const isRefused = e instanceof DOMException && e.name === "NotAllowedError";
      dispatch(
        pastedImageActions.problemReported(
          isRefused
            ? "The browser did not allow reading the clipboard. Allow it and try again, or choose a file instead."
            : "The clipboard could not be read. Choose a file instead.",
        ),
      );
      return null;
    }
  }

  /**
   * Stores one queued picture. Its row follows the store thunk, so a failure shows on the row.
   * Resolves to whether the picture is now stored.
   */
  async function storeQueuedImage(queuedImage: QueuedImage): Promise<boolean> {
    const bytes = getPastedImageBytes(queuedImage.imageKey);
    if (bytes === null) {
      dispatch(
        pastedImageActions.storeFailed({
          imageKey: queuedImage.imageKey,
          message: "This picture is no longer in memory. Paste it again.",
        }),
      );
      return false;
    }
    return await storeImage({
      imageKey: queuedImage.imageKey,
      mimeType: queuedImage.mimeType,
      widthPx: queuedImage.widthPx,
      heightPx: queuedImage.heightPx,
      dataBase64: bytesToBase64(bytes),
    });
  }

  /** One at a time, so a long queue is not sent as a burst of large requests. */
  async function storeAll(queuedImages: QueuedImage[]) {
    for (const queuedImage of queuedImages) {
      await storeQueuedImage(queuedImage);
    }
  }

  function discard(imageKey: string) {
    forgetPastedImage(imageKey);
    dispatch(pastedImageActions.imageDiscarded(imageKey));
  }

  /** Drops the rows that were stored, and the memory behind them. */
  function clearStored(storedImages: QueuedImage[]) {
    for (const storedImage of storedImages) forgetPastedImage(storedImage.imageKey);
    dispatch(pastedImageActions.storedImagesCleared());
  }

  /** Empties the queue and releases every picture's memory. */
  function reset() {
    forgetAllPastedImages();
    dispatch(pastedImageActions.queueReset());
  }

  return { queueFile, queueFromClipboard, storeQueuedImage, storeAll, discard, clearStored, reset };
}
