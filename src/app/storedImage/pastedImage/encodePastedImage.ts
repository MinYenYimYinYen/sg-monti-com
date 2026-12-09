import { PASTE_SOURCE_MAX_SIDE_PX } from "@/app/storedImage/pastedImage/pastedImageConst";
import {
  scaledHeightPx,
  squeezeToFit,
  type EncodedImage,
  type SqueezeResult,
} from "@/app/storedImage/pastedImage/pastedImageSqueeze";

// Browser side of pasting: decode the file, draw it on a white canvas, and encode JPEG. The search
// for a size that fits is `squeezeToFit`; this only supplies the canvas.

async function canvasToJpegBytes({ canvas, quality }: { canvas: HTMLCanvasElement; quality: number }): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("This browser could not encode the picture.");
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Turns a canvas that already holds a picture (a page cut out by the card helper) into JPEG bytes under the
 * storage cap, by the same search as a pasted picture. The canvas is drawn on white, so transparency is not black.
 */
export async function encodeCanvasToFit(source: HTMLCanvasElement): Promise<SqueezeResult> {
  return squeezeToFit({
    sourceWidthPx: source.width,
    sourceHeightPx: source.height,
    encode: async ({ widthPx, quality }): Promise<EncodedImage> => {
      const heightPx = scaledHeightPx({ sourceWidthPx: source.width, sourceHeightPx: source.height, widthPx });
      const canvas = document.createElement("canvas");
      canvas.width = widthPx;
      canvas.height = heightPx;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser could not prepare the picture.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, widthPx, heightPx);
      context.drawImage(source, 0, 0, widthPx, heightPx);
      return { bytes: await canvasToJpegBytes({ canvas, quality }), widthPx, heightPx };
    },
  });
}

/**
 * Turns a pasted or chosen picture into JPEG bytes under the storage cap. The canvas is filled white
 * first, because a PNG snip can be transparent and JPEG has no alpha, which would turn black.
 * Re-encoding also drops whatever metadata the file carried.
 */
export async function encodePastedFile(file: File): Promise<SqueezeResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return { ok: false, message: "That picture could not be read. Try a PNG or JPEG." };
  }

  try {
    if (bitmap.width > PASTE_SOURCE_MAX_SIDE_PX || bitmap.height > PASTE_SOURCE_MAX_SIDE_PX) {
      return { ok: false, message: "That picture is far larger than a card needs. Crop it first." };
    }

    return await squeezeToFit({
      sourceWidthPx: bitmap.width,
      sourceHeightPx: bitmap.height,
      encode: async ({ widthPx, quality }): Promise<EncodedImage> => {
        const heightPx = scaledHeightPx({
          sourceWidthPx: bitmap.width,
          sourceHeightPx: bitmap.height,
          widthPx,
        });
        const canvas = document.createElement("canvas");
        canvas.width = widthPx;
        canvas.height = heightPx;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("This browser could not prepare the picture.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, widthPx, heightPx);
        context.drawImage(bitmap, 0, 0, widthPx, heightPx);
        return { bytes: await canvasToJpegBytes({ canvas, quality }), widthPx, heightPx };
      },
    });
  } finally {
    bitmap.close();
  }
}
