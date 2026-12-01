import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import { STORED_IMAGE_MIME_TYPES } from "@/app/storedImage/storedImageConst";

export type StoredImageMimeType = (typeof STORED_IMAGE_MIME_TYPES)[number];

/**
 * What the client knows about a stored picture: metadata only. The bytes are never in this type,
 * in a list payload or in Redux; the browser fetches them from `storedImageUrl(imageKey)`.
 *
 * `uploadedBySaId` is authored content (src/lib/mongoose/mongo.readme.md section 4): the picture is
 * still useful to the team without the uploader, so it is kept when the user is deleted and is not
 * in `deleteUserReferences`.
 */
export type StoredImageDoc = CreatedUpdated & {
  imageKey: string;
  mimeType: StoredImageMimeType;
  widthPx: number;
  heightPx: number;
  byteLength: number;
  uploadedBySaId: string;
};

/** The stored document, with its bytes. Server only: imported by the model and the two route files, never by a client file. */
export type StoredImageStoredDoc = StoredImageDoc & {
  data: Buffer;
};

export type CreateStoredImageParams = {
  imageKey: string;
  mimeType: StoredImageMimeType;
  widthPx: number;
  heightPx: number;
  dataBase64: string;
};
