"use client";

import { useStoredImages } from "@/app/storedImage/useStoredImages";

/**
 * Loads the metadata that `StoredImage` needs, and renders nothing. It is mounted without checking
 * `storedImage.read` (load hooks take no permission flags, see AGENTS.md): a user without it gets
 * the one combined access-denied toast, and a card's picture then shows as an icon (`CardPicture`).
 */
export function StoredImagesLoader() {
  useStoredImages();
  return null;
}
