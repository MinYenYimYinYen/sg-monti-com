"use client";

import { useState } from "react";
import { Button } from "@/style/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/style/components/dialog";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";
import { STUDY_DECK_DESCRIPTION_MAX_LENGTH, STUDY_DECK_TITLE_MAX_LENGTH } from "@/app/studyDecks/studyDeckConst";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";
import { TextAreaField } from "@/app/learn/admin/_components/TextAreaField";
import { useDeckAuthoring } from "@/app/learn/admin/useDeckAuthoring";

/**
 * Makes a deck (`deck` is null) or edits one. Mount it with a `key` per deck: the fields start from
 * the deck and are not synced afterwards. A new deck has no sections: the manager adds the first
 * one from the section column.
 */
export function DeckFormDialog({
  deck,
  onCreatedAction,
  onCloseAction,
}: {
  deck: StudyDeckDoc | null;
  /** Called with the key of a deck that was just made, so the screen can select it. Not called for an edit. */
  onCreatedAction: (deckKey: string) => void;
  onCloseAction: () => void;
}) {
  const { createDeck, editDeck } = useDeckAuthoring();
  const [title, setTitle] = useState(deck?.title ?? "");
  const [description, setDescription] = useState(deck?.description ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const canSubmit = title.trim() !== "" && !isSaving;

  // The saves report a failure with a toast, and the dialog closes either way. Closing on a
  // failure loses what was typed, which is accepted: it is how the app's other saves behave.
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setIsSaving(true);
    const fields = { title: title.trim(), description: description.trim() };
    if (deck === null) {
      onCreatedAction(await createDeck(fields));
    } else {
      await editDeck({ deckKey: deck.deckKey, ...fields });
    }
    onCloseAction();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onCloseAction()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{deck === null ? "New deck" : "Edit deck"}</DialogTitle>
            <DialogDescription>
              {deck === null
                ? "A deck is a set of cards a learner studies for one goal, such as a licensing exam."
                : "Changing a deck does not affect anyone's progress."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="deck-title">Title</Label>
              <span className="text-xs text-muted-foreground">
                {title.length}/{STUDY_DECK_TITLE_MAX_LENGTH}
              </span>
            </div>
            <Input
              id="deck-title"
              value={title}
              maxLength={STUDY_DECK_TITLE_MAX_LENGTH}
              autoFocus
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <TextAreaField
            id="deck-description"
            label="Description"
            value={description}
            maxLength={STUDY_DECK_DESCRIPTION_MAX_LENGTH}
            rows={4}
            onChangeAction={setDescription}
          />

          <DialogFooter>
            <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={onCloseAction}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {deck === null ? "Create deck" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
