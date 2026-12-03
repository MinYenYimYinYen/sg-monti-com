type PictureSize = { widthPx: number; heightPx: number };

/**
 * The size of a card's picture, from wherever it is known: a picture still waiting in the paste
 * queue, or the stored pictures' metadata. Null when neither knows it (the metadata is not loaded,
 * or the user cannot read pictures). Plain inputs, so a component passes what `useSelector` gave it.
 */
export function findPictureSize({
  imageKey,
  queuedImages,
  storedDocByKey,
}: {
  imageKey: string;
  queuedImages: (PictureSize & { imageKey: string })[];
  storedDocByKey: Map<string, PictureSize>;
}): PictureSize | null {
  const queuedImage = queuedImages.find((candidate) => candidate.imageKey === imageKey);
  const known = queuedImage ?? storedDocByKey.get(imageKey);
  return known === undefined ? null : { widthPx: known.widthPx, heightPx: known.heightPx };
}
