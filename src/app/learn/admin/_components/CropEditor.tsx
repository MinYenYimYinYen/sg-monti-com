"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { CropSurface } from "@/app/learn/_components/CropSurface";
import { CroppedPicture } from "@/app/learn/_components/CroppedPicture";
import { findPictureSize } from "@/app/learn/_lib/pictureSize";
import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/** The tallest the picture is shown while its crop is drawn, so a tall picture does not fill the dialog. */
const CROP_SURFACE_MAX_HEIGHT_PX = 256;

/**
 * Draws and shows the crop of the card's picture. The picture is shown whole with a box to drag over
 * it, and the cropped result is shown beside it as the learner will see it. The crop is non-
 * destructive: the stored picture is untouched, and "Show the whole picture" just clears the box.
 *
 * Setting the crop needs what saving the card needs (`canEdit`, from `studyCards.write`), not the
 * picture capability: the picture itself is not changed.
 */
export function CropEditor({
  imageKey,
  crop,
  canEdit,
  onChangeAction,
}: {
  imageKey: string;
  crop: CardImageCrop | null;
  canEdit: boolean;
  onChangeAction: (crop: CardImageCrop | null) => void;
}) {
  const queuedImages = useSelector(pastedImageSelect.queuedImages);
  const storedDocByKey = useSelector(storedImageSelect.docByKey);
  const size = findPictureSize({ imageKey, queuedImages, storedDocByKey });

  return (
    <div className="flex flex-col gap-2">
      {/* Nothing to draw on until the picture's size is known: the surface is sized from it. */}
      {size !== null && (
        <CropSurface
          crop={crop}
          widthPx={size.widthPx}
          heightPx={size.heightPx}
          maxHeightPx={CROP_SURFACE_MAX_HEIGHT_PX}
          isDisabled={!canEdit}
          onChangeAction={onChangeAction}
        >
          <CroppedPicture
            imageKey={imageKey}
            crop={null}
            alt="The picture for this card, to crop"
            className="h-full w-full"
          />
        </CropSurface>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-muted-foreground">
          {crop === null ? "Drag over the picture to show only part of it." : "Only the boxed part is shown."}
        </span>
        {crop !== null && (
          <Button
            type="button"
            size="sm"
            variant="primary"
            intensity="ghost"
            disabled={!canEdit}
            onClick={() => onChangeAction(null)}
          >
            Show the whole picture
          </Button>
        )}
      </div>

      {crop !== null && (
        <div className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">As the learner sees it:</span>
          <CroppedPicture
            imageKey={imageKey}
            crop={crop}
            alt="The cropped picture"
            className="w-48 max-w-full overflow-hidden rounded-md border border-border"
          />
        </div>
      )}
    </div>
  );
}
