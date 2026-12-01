import { IMG_BYTE_LIMIT, IMG_MAX_SIDE_PX } from "@/app/storedImage/storedImageConst";
import {
  PASTE_JPEG_QUALITY_STEPS,
  PASTE_MINIMUM_WIDTH_PX,
  PASTE_SHRINK_FACTOR,
  PASTE_TARGET_WIDTH_PX,
} from "@/app/storedImage/pastedImage/pastedImageConst";

// Shrinks a picture until it fits the storage cap. The encoder is injected (a canvas in the browser,
// a fake in a test), so the search itself is pure and testable.

export type EncodedImage = { bytes: Uint8Array; widthPx: number; heightPx: number };

/** Encodes the source at a width and JPEG quality (0 to 1). Height follows from the aspect ratio. */
export type EncodeJpeg = (params: { widthPx: number; quality: number }) => Promise<EncodedImage>;

export type SqueezeResult = { ok: true; image: EncodedImage } | { ok: false; message: string };

/** The height that keeps the source's aspect ratio at a given width. */
export function scaledHeightPx({
  sourceWidthPx,
  sourceHeightPx,
  widthPx,
}: {
  sourceWidthPx: number;
  sourceHeightPx: number;
  widthPx: number;
}): number {
  return Math.max(1, Math.round((sourceHeightPx * widthPx) / sourceWidthPx));
}

/**
 * Widths to try, largest first: the widest allowed, then each shrink step down to the minimum.
 * The widest allowed is bounded three ways: the target, the source itself (never enlarged), and
 * the width at which the scaled height reaches `IMG_MAX_SIDE_PX`, so a tall snip is not refused by
 * the server for its height. Widths are floored so the height can never round past that cap.
 */
export function buildWidthSteps({
  sourceWidthPx,
  sourceHeightPx,
}: {
  sourceWidthPx: number;
  sourceHeightPx: number;
}): number[] {
  const widestAllowed = Math.min(
    PASTE_TARGET_WIDTH_PX,
    sourceWidthPx,
    (IMG_MAX_SIDE_PX * sourceWidthPx) / sourceHeightPx,
  );

  const widths: number[] = [];
  let width = widestAllowed;
  while (width >= PASTE_MINIMUM_WIDTH_PX) {
    widths.push(Math.floor(width));
    width *= PASTE_SHRINK_FACTOR;
  }
  // A source narrower than the minimum is still worth trying once, at its own width.
  if (widths.length === 0) widths.push(Math.max(1, Math.floor(widestAllowed)));
  return [...new Set(widths)];
}

/**
 * Tries each width from largest to smallest and, at each, each quality from best to worst, and keeps
 * the first result that fits `IMG_BYTE_LIMIT`.
 */
export async function squeezeToFit({
  sourceWidthPx,
  sourceHeightPx,
  encode,
}: {
  sourceWidthPx: number;
  sourceHeightPx: number;
  encode: EncodeJpeg;
}): Promise<SqueezeResult> {
  for (const widthPx of buildWidthSteps({ sourceWidthPx, sourceHeightPx })) {
    for (const quality of PASTE_JPEG_QUALITY_STEPS) {
      const image = await encode({ widthPx, quality });
      if (image.bytes.length <= IMG_BYTE_LIMIT) return { ok: true, image };
    }
  }
  const limitKb = Math.round(IMG_BYTE_LIMIT / 1024);
  return {
    ok: false,
    message: `This picture is too detailed to fit in ${limitKb} KB. Crop it tighter and try again.`,
  };
}
