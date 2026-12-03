import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

// Pure math for a card picture's crop: a rectangle in fractions (0 to 1) of the whole picture, so it
// survives resizing. Shared by the editor that draws it and by every screen that shows it.

/**
 * The smallest box, as a fraction of either side, that counts as a crop. A drag smaller than this is
 * a click that wobbled, and changes nothing.
 */
export const CROP_MIN_FRACTION = 0.03;

// A box that reaches every edge of the picture (give or take this) is the whole picture, so it is
// no crop at all.
const FULL_PICTURE_TOLERANCE = 0.005;

// Edges are rounded to four decimals so a crop compares equal after a save and reload.
const FRACTION_DECIMALS = 10000;

/** A point on a picture, as fractions of its width and height. */
export type FractionPoint = { x: number; y: number };

function clampFraction(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function roundFraction(value: number): number {
  return Math.round(value * FRACTION_DECIMALS) / FRACTION_DECIMALS;
}

/** Where a pointer is on a picture whose on-screen box is `rect`, kept inside the picture. */
export function pointToFraction({
  clientX,
  clientY,
  rect,
}: {
  clientX: number;
  clientY: number;
  rect: { left: number; top: number; width: number; height: number };
}): FractionPoint {
  if (rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
  return {
    x: clampFraction((clientX - rect.left) / rect.width),
    y: clampFraction((clientY - rect.top) / rect.height),
  };
}

/**
 * The box between two points, whichever way it was dragged. Each edge is rounded on its own and the
 * size is the difference, so the box can never round past the edge of the picture (the server
 * refuses a crop that does).
 */
export function boxFromPoints({ start, end }: { start: FractionPoint; end: FractionPoint }): CardImageCrop {
  const left = roundFraction(Math.min(start.x, end.x));
  const right = roundFraction(Math.max(start.x, end.x));
  const top = roundFraction(Math.min(start.y, end.y));
  const bottom = roundFraction(Math.max(start.y, end.y));
  return { x: left, y: top, width: roundFraction(right - left), height: roundFraction(bottom - top) };
}

/** True when the box is big enough to be a crop on purpose. */
export function isUsableCrop(crop: CardImageCrop): boolean {
  return crop.width >= CROP_MIN_FRACTION && crop.height >= CROP_MIN_FRACTION;
}

/** The crop to keep: null when the box covers the whole picture, which is the same as no crop. */
export function normalizeCrop(crop: CardImageCrop): CardImageCrop | null {
  const coversWholePicture =
    crop.x <= FULL_PICTURE_TOLERANCE &&
    crop.y <= FULL_PICTURE_TOLERANCE &&
    crop.x + crop.width >= 1 - FULL_PICTURE_TOLERANCE &&
    crop.y + crop.height >= 1 - FULL_PICTURE_TOLERANCE;
  return coversWholePicture ? null : crop;
}

/**
 * How to show only the cropped part of a picture: a frame with the crop's own shape (width over
 * height in pixels, so the part is not stretched), and the whole picture laid inside it, enlarged
 * and shifted so the box fills the frame. The offsets are percentages of the frame, which stay
 * correct at any frame size; `top` is a share of the frame's height, and works out to
 * `y / height` because the frame's height already follows the crop's shape.
 */
export function cropFrameLayout({
  crop,
  widthPx,
  heightPx,
}: {
  crop: CardImageCrop;
  widthPx: number;
  heightPx: number;
}): { aspectRatio: number; pictureStyle: { width: string; left: string; top: string } } {
  return {
    aspectRatio: (crop.width * widthPx) / (crop.height * heightPx),
    pictureStyle: {
      width: `${100 / crop.width}%`,
      left: `${(-crop.x / crop.width) * 100}%`,
      top: `${(-crop.y / crop.height) * 100}%`,
    },
  };
}

/**
 * The shape and widest width for showing a whole picture no taller than `maxHeightPx`, never
 * enlarged past its own size. The crop surface sets both on its wrapper, so the wrapper is exactly
 * the picture and the fractions of a drag are fractions of the picture. Left to the browser, a
 * picture capped only by `max-height` keeps its natural width in the layout, and the wrapper ends up
 * wider than the picture it holds.
 */
export function fitWithinHeight({
  widthPx,
  heightPx,
  maxHeightPx,
}: {
  widthPx: number;
  heightPx: number;
  maxHeightPx: number;
}): { aspectRatio: number; maxWidthPx: number } {
  if (widthPx <= 0 || heightPx <= 0) return { aspectRatio: 1, maxWidthPx: maxHeightPx };
  const aspectRatio = widthPx / heightPx;
  return { aspectRatio, maxWidthPx: Math.min(widthPx, Math.floor(maxHeightPx * aspectRatio)) };
}

/** Where a crop's box sits over the whole picture, as percentages, for drawing it. */
export function selectionStyle(crop: CardImageCrop): { left: string; top: string; width: string; height: string } {
  return {
    left: `${crop.x * 100}%`,
    top: `${crop.y * 100}%`,
    width: `${crop.width * 100}%`,
    height: `${crop.height * 100}%`,
  };
}
