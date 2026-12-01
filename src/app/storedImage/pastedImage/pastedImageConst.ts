import { IMG_MAX_SIDE_PX } from "@/app/storedImage/storedImageConst";

// Tuning for shrinking a pasted picture in the browser until it fits `IMG_BYTE_LIMIT`.

/** A pasted or chosen file larger than this is refused before it is decoded. */
export const PASTE_SOURCE_BYTE_LIMIT = 20 * 1024 * 1024;

/** A picture with a side longer than this is refused: it is far larger than a card needs, and decoding it is costly. */
export const PASTE_SOURCE_MAX_SIDE_PX = IMG_MAX_SIDE_PX * 4;

/** Where the squeeze starts. */
export const PASTE_TARGET_WIDTH_PX = 1000;

/** The squeeze never goes narrower than this unless the source already is. */
export const PASTE_MINIMUM_WIDTH_PX = 400;

/** Each size reduction multiplies the width by this. */
export const PASTE_SHRINK_FACTOR = 0.85;

/** Best first. Quality drops before size, because a blurrier diagram reads better than a smaller one. */
export const PASTE_JPEG_QUALITY_STEPS = [0.8, 0.7, 0.6, 0.5] as const;
