"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/style/components/dialog";
import { UnsavedChangesDialog } from "@/components/EntityFileControls/UnsavedChangesDialog";
import { nextSortOrder } from "@/lib/primatives/typeUtils/reorderKeys";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { pastedImageSelect } from "@/app/storedImage/pastedImage/pastedImageSelect";
import { usePastedImage } from "@/app/storedImage/pastedImage/usePastedImage";
import { CardFormFields } from "@/app/learn/admin/_components/CardFormFields";
import { useCardAuthoring } from "@/app/learn/admin/useCardAuthoring";
import type { CardAnswerFormat } from "@/app/learn/admin/_lib/cardAnswerDraft";
import { CardPreviewDialog } from "@/app/learn/admin/_components/CardPreviewDialog";
import {
  buildSaveParams,
  draftFromCard,
  faceFromDraft,
  isDraftDirty,
  isDraftPreviewable,
  isDraftSavable,
} from "@/app/learn/admin/_lib/cardDraft";

/** What "Save and add another" keeps for the next card, because a deck author enters many similar cards in a row. */
export type CardCarryOver = { sectionKey: string; format: CardAnswerFormat };

/**
 * Makes a card (`card` is null) or edits one. Mount it with a `key` per card, or per new card: the
 * fields start from the card and are not synced afterwards. Closing with unsaved changes asks first.
 *
 * A new card starts in `initialSectionKey` and `initialFormat`. Choosing another section on an
 * existing card moves it: it goes to the end of that section. "Save and add another" is for new
 * cards only: it saves, then asks the screen to mount a fresh dialog (`onAddAnotherAction`) that
 * keeps the section and answer format.
 */
export function CardFormDialog({
  deckKey,
  card,
  initialSectionKey,
  initialFormat,
  onAddAnotherAction,
  onCloseAction,
}: {
  deckKey: string;
  card: StudyCardDoc | null;
  initialSectionKey: string;
  initialFormat: CardAnswerFormat;
  onAddAnotherAction: (carryOver: CardCarryOver) => void;
  onCloseAction: () => void;
}) {
  const { saveCard } = useCardAuthoring();
  const { storeQueuedImage } = usePastedImage();
  const cardsBySectionKey = useSelector(studyCardSelect.docsBySectionKey);
  const queuedImages = useSelector(pastedImageSelect.queuedImages);
  const [draft, setDraft] = useState(() => draftFromCard({ card, initialSectionKey, initialFormat }));
  // Minted once per mounted dialog, so a retry after a failed save reuses the key and cannot make
  // a second card.
  const [newCardKey] = useState(() => crypto.randomUUID());
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);

  const isDirty = isDraftDirty({ draft, card });
  const canSubmit = isDraftSavable(draft) && !isSaving;
  const destinationCards = cardsBySectionKey.get(draft.sectionKey) ?? [];

  /**
   * Stores the card's picture if it is still waiting in the paste queue, then saves the card with
   * its key. Both steps are safe to repeat: the picture's key is the one it will be stored under and
   * a store is insert-only, and the card's key is minted once. If the picture cannot be stored the
   * card is not saved, and the dialog stays open with what was typed (the picture's row says why, and
   * the thunk has toasted). Returns whether the card was saved.
   */
  async function save(): Promise<boolean> {
    setIsSaving(true);
    const waitingPicture = queuedImages.find(
      (queuedImage) => queuedImage.imageKey === draft.imageKey && queuedImage.status !== "stored",
    );
    if (waitingPicture !== undefined && !(await storeQueuedImage(waitingPicture))) {
      setIsSaving(false);
      return false;
    }
    await saveCard(
      buildSaveParams({
        draft,
        card,
        cardKey: newCardKey,
        deckKey,
        destinationSortOrder: nextSortOrder(destinationCards.map((destinationCard) => destinationCard.sortOrder)),
      }),
    );
    return true;
  }

  // A failed card save reports with a toast, and the dialog closes either way (see DeckFormDialog).
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    if (await save()) onCloseAction();
  }

  async function submitAndAddAnother() {
    if (!canSubmit) return;
    if (await save()) onAddAnotherAction({ sectionKey: draft.sectionKey, format: draft.format });
  }

  function requestClose() {
    if (isSaving) return;
    if (isDirty) {
      setIsConfirmingDiscard(true);
      return;
    }
    onCloseAction();
  }

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && requestClose()}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <form onSubmit={submit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{card === null ? "New card" : "Edit card"}</DialogTitle>
              <DialogDescription>
                The prompt is what the learner is asked, and it can be shown either way round: for a list, it is
                the list&apos;s name.
              </DialogDescription>
            </DialogHeader>

            <CardFormFields deckKey={deckKey} card={card} draft={draft} onChangeAction={setDraft} />

            <DialogFooter>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!isDraftPreviewable(draft)}
                onClick={() => setIsPreviewing(true)}
              >
                Preview
              </Button>
              <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={requestClose}>
                Cancel
              </Button>
              {card === null && (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  intensity="soft"
                  disabled={!canSubmit}
                  onClick={submitAndAddAnother}
                >
                  Save and add another
                </Button>
              )}
              <Button type="submit" size="sm" disabled={!canSubmit}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {isPreviewing && <CardPreviewDialog face={faceFromDraft(draft)} onCloseAction={() => setIsPreviewing(false)} />}

      <UnsavedChangesDialog
        open={isConfirmingDiscard}
        entityName={null}
        onDiscardAction={onCloseAction}
        onCancelAction={() => setIsConfirmingDiscard(false)}
      />
    </>
  );
}
