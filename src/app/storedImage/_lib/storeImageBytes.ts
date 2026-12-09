import { AppError } from "@/lib/errors/AppError";
import { cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { StoredImageModel } from "@/app/storedImage/StoredImageModel";
import type { StoredImageDoc, StoredImageMimeType } from "@/app/storedImage/StoredImageTypes";

/**
 * Stores a checked picture under `imageKey`, for any server code that has bytes in hand. The caller has
 * already run `checkImageUpload` and holds `can.storedImage.write`. Insert-only: a repeat with an existing
 * key changes nothing and returns what is stored, so a retry is safe.
 */
export async function storeImageBytes({
  imageKey,
  mimeType,
  widthPx,
  heightPx,
  bytes,
}: {
  imageKey: string;
  mimeType: StoredImageMimeType;
  widthPx: number;
  heightPx: number;
  bytes: Buffer;
}): Promise<StoredImageDoc> {
  const uploadedBySaId = await getCurrentUserSaId();
  await connectToMongoDB();

  // One atomic, insert-only step. `$setOnInsert` writes nothing when the key already exists, and
  // `timestamps: false` keeps a repeat from bumping `updatedAt`, so we set both timestamps
  // ourselves on insert. The filter supplies `imageKey`.
  const now = new Date();
  await StoredImageModel.updateOne(
    { imageKey },
    {
      $setOnInsert: {
        mimeType,
        widthPx,
        heightPx,
        byteLength: bytes.length,
        data: bytes,
        uploadedBySaId,
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true, timestamps: false },
  );

  const stored = await StoredImageModel.findOne({ imageKey }).select({ data: 0 }).lean();
  if (!stored) {
    throw new AppError({ message: "The picture could not be saved. Try again.", type: "VALIDATION_ERROR", statusCode: 400 });
  }
  return cleanMongoObject(stored);
}
