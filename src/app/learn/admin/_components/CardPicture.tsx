"use client";

import { Image as ImageIcon } from "lucide-react";
import { useSelector } from "react-redux";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { CroppedPicture } from "@/app/learn/_components/CroppedPicture";
import type { CardImage } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * A card's picture as a small thumbnail, with its crop, or an icon while the picture's metadata is
 * not loaded (the user cannot read pictures, or the list is still loading). The thumbnail has a
 * fixed width and takes its height from the picture's (or the crop's) shape.
 */
export function CardPicture({ image }: { image: CardImage }) {
  const isKnown = useSelector(storedImageSelect.docByKey).has(image.imageKey);

  if (!isKnown) {
    return <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-label="Has a picture" />;
  }
  return (
    <CroppedPicture
      imageKey={image.imageKey}
      crop={image.crop}
      alt="The card's picture"
      className="w-16 shrink-0 overflow-hidden rounded border border-border"
    />
  );
}
