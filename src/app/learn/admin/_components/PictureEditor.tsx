"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Label } from "@/style/components/label";
import { can } from "@/permission/can";
import { Notice } from "@/app/permission/_components/Notice";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import type { CardImageCrop } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { CropEditor } from "@/app/learn/admin/_components/CropEditor";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { usePastedImage } from "@/app/storedImage/pastedImage/usePastedImage";

/**
 * The picture half of the card editor. A picture comes from a **Paste picture** button (it reads the
 * clipboard on a click, so there is no Ctrl+V listener to fight with the text fields) or from a file.
 * Either way it only joins the paste queue in memory: it is stored when the card is saved, so a card
 * that is discarded leaves nothing behind. The draft holds just its key.
 *
 * Once there is a picture it can be cropped (`CropEditor`): a box dragged over it, kept as fractions.
 * A new picture always starts with no crop.
 *
 * Replacing or removing a picture that is still only in the queue releases it. One that is already
 * stored is left alone here: when the card is saved, the server deletes the old picture if no other
 * card shows it (`studyCards.save`, through the delete engine).
 *
 * The queue is emptied when the editor goes away, so a discarded card holds no picture in memory.
 * Needs `storedImage.write` to add one (disabled, not hidden, without it); removing one from a card
 * needs only what saving the card needs.
 */
export function PictureEditor({
  imageKey,
  crop,
  onChangeAction,
}: {
  imageKey: string | null;
  crop: CardImageCrop | null;
  /** A new picture, or none, always starts with no crop: a crop is a box on one particular picture. */
  onChangeAction: (change: { imageKey: string | null; crop: CardImageCrop | null }) => void;
}) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const queuedImages = useSelector(pastedImageSelect.queuedImages);
  const isEncoding = useSelector(pastedImageSelect.isEncoding);
  const problem = useSelector(pastedImageSelect.problem);
  const isStored = useSelector(storedImageSelect.docByKey).has(imageKey ?? "");
  const { queueFile, queueFromClipboard, discard, reset } = usePastedImage();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canAdd = allows(can.storedImage.write) && !isEncoding;
  const queuedImage = queuedImages.find((candidate) => candidate.imageKey === imageKey) ?? null;

  // An effect event sees the latest `reset` without re-subscribing the cleanup.
  const resetQueue = useEffectEvent(reset);
  useEffect(() => () => resetQueue(), []);

  // Releases the picture being replaced when it is only in the queue (a stored one is not in it, so
  // this does nothing for it), then makes `newImageKey` the card's picture, or none.
  function replacePicture(newImageKey: string | null) {
    if (imageKey !== null) discard(imageKey);
    onChangeAction({ imageKey: newImageKey, crop: null });
  }

  async function pasteFromClipboard() {
    const newImageKey = await queueFromClipboard();
    if (newImageKey !== null) replacePicture(newImageKey);
  }

  async function chooseFile(file: File) {
    const newImageKey = await queueFile(file);
    if (newImageKey !== null) replacePicture(newImageKey);
  }

  return (
    <div className="flex flex-col gap-2">
      <Label>Picture (optional)</Label>

      {imageKey !== null && (queuedImage !== null || isStored) && (
        <CropEditor
          imageKey={imageKey}
          crop={crop}
          canEdit={allows(can.studyCards.write)}
          onChangeAction={(newCrop) => onChangeAction({ imageKey, crop: newCrop })}
        />
      )}
      {imageKey !== null && queuedImage === null && !isStored && (
        <p className="text-sm text-muted-foreground">This card has a picture, which cannot be shown here.</p>
      )}
      {queuedImage !== null && queuedImage.status !== "stored" && (
        <p className="text-xs text-muted-foreground">It is saved with the card.</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="primary"
          intensity="soft"
          disabled={!canAdd}
          onClick={() => void pasteFromClipboard()}
        >
          Paste picture
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void chooseFile(file);
            event.target.value = "";
          }}
        />
        <Button
          type="button"
          size="sm"
          variant="primary"
          intensity="soft"
          disabled={!canAdd}
          onClick={() => fileInputRef.current?.click()}
        >
          Choose a file
        </Button>
        {imageKey !== null && (
          <Button type="button" size="sm" variant="destructive" intensity="ghost" onClick={() => replacePicture(null)}>
            Remove picture
          </Button>
        )}
        {isEncoding && <span className="text-xs text-muted-foreground">Preparing the picture...</span>}
      </div>

      {!allows(can.storedImage.write) && (
        <p className="text-xs text-muted-foreground">You need write access to pictures to add one.</p>
      )}
      {problem !== null && <Notice tone="warning">{problem}</Notice>}
    </div>
  );
}
