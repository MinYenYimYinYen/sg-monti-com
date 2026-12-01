/** Largest picture the server stores, in decoded bytes. The browser squeezes a picture to fit before upload. */
export const IMG_BYTE_LIMIT = 500 * 1024;

/** Longest side of a stored picture, in pixels. */
export const IMG_MAX_SIDE_PX = 2000;

export const STORED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** How long a loaded list of picture metadata counts as fresh. */
export const STORED_IMAGE_LIST_STALE_MS = 15 * 60 * 1000;
