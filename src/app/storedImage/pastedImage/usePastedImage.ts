import { useAppDispatch } from "@/lib/hooks/redux";
import { useStoredImages } from "@/app/storedImage/useStoredImages";
import type { QueuedImage } from "@/app/storedImage/pastedImage/PastedImageTypes";
import { encodePastedFile } from "@/app/storedImage/pastedImage/encodePastedImage";
import {
  forgetAllPastedImages,
  forgetPastedImage,
  getPastedImageBytes,
  rememberPastedImage,
} from "@/app/storedImage/pastedImage/pastedImageBytes";
import { bytesToBase64, checkImageSource } from "@/app/storedImage/pastedImage/pastedImageLogic";
import { pastedImageActions } from "@/app/storedImage/pastedImage/pastedImageSlice";

/**
 * Actions for the queue of pasted pictures. Nothing is stored until `storeImage` or `storeAll` is
 * called. It has no listener, so any number of components may use it; the paste listener is
 * `usePasteCapture`. Read the queue with `useSelector(pastedImageSelect.queuedImages)`.
 * Call it from a component inside the `storedImage.read` gate, because it uses `useStoredImages`.
 */
export function usePastedImage() {
  const dispatch = useAppDispatch();
  const { storeImage } = useStoredImages();

  /** Decodes and shrinks a pasted or chosen file, then adds it to the queue. */
  async function queueFile(file: File) {
    const sourceProblem = checkImageSource({ type: file.type, size: file.size });
    if (sourceProblem !== null) {
      dispatch(pastedImageActions.problemReported(sourceProblem));
      return;
    }

    dispatch(pastedImageActions.encodingStarted());
    try {
      const squeezed = await encodePastedFile(file);
      if (!squeezed.ok) {
        dispatch(pastedImageActions.problemReported(squeezed.message));
        return;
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
    } catch (e) {
      dispatch(
        pastedImageActions.problemReported(e instanceof Error ? e.message : "The picture could not be prepared."),
      );
    } finally {
      dispatch(pastedImageActions.encodingFinished());
    }
  }

  /** Stores one queued picture. Its row follows the store thunk, so a failure shows on the row. */
  async function storeQueuedImage(queuedImage: QueuedImage) {
    const bytes = getPastedImageBytes(queuedImage.imageKey);
    if (bytes === null) {
      dispatch(
        pastedImageActions.storeFailed({
          imageKey: queuedImage.imageKey,
          message: "This picture is no longer in memory. Paste it again.",
        }),
      );
      return;
    }
    await storeImage({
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

  return { queueFile, storeQueuedImage, storeAll, discard, clearStored, reset };
}
