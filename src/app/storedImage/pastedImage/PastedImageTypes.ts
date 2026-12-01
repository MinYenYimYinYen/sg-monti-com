import type { StoredImageMimeType } from "@/app/storedImage/StoredImageTypes";

/**
 * Where a queued picture stands. `stored` stays on the row until the user clears it, so the result
 * is visible. A `failed` row can be saved again: the key is the one the stored picture will have,
 * and `create` is insert-only, so a repeat is safe.
 */
export type QueuedImageStatus = "queued" | "storing" | "stored" | "failed";

/**
 * A picture that was pasted or chosen and is waiting to be stored. Client-only UI state, so it has
 * no Doc type. It holds no bytes: they are in `pastedImageBytes.ts`, outside Redux, and
 * `previewUrl` is an object URL for them.
 */
export type QueuedImage = {
  /** Minted at paste time. It is the key the picture is stored under. */
  imageKey: string;
  previewUrl: string;
  mimeType: StoredImageMimeType;
  widthPx: number;
  heightPx: number;
  byteLength: number;
  status: QueuedImageStatus;
  failureMessage: string | null;
};
