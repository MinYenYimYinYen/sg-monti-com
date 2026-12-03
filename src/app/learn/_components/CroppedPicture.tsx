"use client";

import Image from "next/image";
import { useSelector } from "react-redux";
import { StoredImage } from "@/app/storedImage/_components/StoredImage";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { CropFrame } from "@/app/learn/_components/CropFrame";
import { findPictureSize } from "@/app/learn/_lib/pictureSize";
import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * A card's picture, cropped. It finds the picture wherever it is: still waiting in the paste queue
 * (shown from the browser's own copy) or stored (through `StoredImage`, which keeps its
 * session-refresh retry). Renders nothing until it knows the picture's size, because the crop's
 * shape depends on it. The stored pictures' metadata must be loaded for a stored one.
 *
 * `className` sizes the frame, so give it a width. The picture fills the frame's width and takes its
 * height from its own shape, which is what a crop needs. With a `crop` of null it is the whole
 * picture: inside `CropSurface` the frame is given `h-full w-full`, and the surface already has the
 * picture's exact shape, so the picture fills it with nothing left over.
 */
export function CroppedPicture({
  imageKey,
  crop,
  alt,
  className,
  imageClassName = "block h-auto w-full max-w-none",
}: {
  imageKey: string;
  crop: CardImageCrop | null;
  alt: string;
  className?: string;
  imageClassName?: string;
}) {
  const queuedImages = useSelector(pastedImageSelect.queuedImages);
  const storedDocByKey = useSelector(storedImageSelect.docByKey);
  const size = findPictureSize({ imageKey, queuedImages, storedDocByKey });
  if (size === null) return null;
  const queuedImage = queuedImages.find((candidate) => candidate.imageKey === imageKey);

  return (
    <CropFrame crop={crop} widthPx={size.widthPx} heightPx={size.heightPx} className={className}>
      {queuedImage ? (
        // A blob: URL from this browser, so there is nothing for the optimizer to fetch.
        <Image
          src={queuedImage.previewUrl}
          width={queuedImage.widthPx}
          height={queuedImage.heightPx}
          alt={alt}
          unoptimized
          className={imageClassName}
        />
      ) : (
        <StoredImage imageKey={imageKey} alt={alt} className={imageClassName} />
      )}
    </CropFrame>
  );
}
