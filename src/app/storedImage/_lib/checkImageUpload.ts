import { IMG_BYTE_LIMIT } from "@/app/storedImage/storedImageConst";
import { detectImageMimeType } from "@/app/storedImage/storedImageLogic";
import type { StoredImageMimeType } from "@/app/storedImage/StoredImageTypes";

export type ImageCheck = { ok: true; bytes: Buffer } | { ok: false; message: string };

/**
 * Decodes an upload and checks the bytes themselves: not empty, within the limit, and really the
 * type the caller declared. The width and height are the caller's word: reading them would mean
 * decoding the picture, and only a user holding `storedImage.write` can send them.
 */
export function checkImageUpload({
  dataBase64,
  mimeType,
}: {
  dataBase64: string;
  mimeType: StoredImageMimeType;
}): ImageCheck {
  const bytes = Buffer.from(dataBase64, "base64");
  if (bytes.length === 0) return { ok: false, message: "The picture is empty." };
  if (bytes.length > IMG_BYTE_LIMIT) {
    return { ok: false, message: `This picture is larger than ${Math.round(IMG_BYTE_LIMIT / 1024)} KB.` };
  }

  const detected = detectImageMimeType(bytes);
  if (detected === null) return { ok: false, message: "Only JPEG, PNG and WebP pictures are stored." };
  if (detected !== mimeType) return { ok: false, message: "The picture is not the type it was declared to be." };
  return { ok: true, bytes };
}
