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
import { STUDY_SECTION_TITLE_MAX_LENGTH } from "@/app/studyDecks/studySections/studySectionConst";
import type { StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";
import { useSectionAuthoring } from "@/app/learn/admin/useSectionAuthoring";

/**
 * Adds a section to a deck (`section` is null) or renames one. Mount it with a `key` per section:
 * the field starts from the section and is not synced afterwards. A new section goes at the end of
 * the deck, at `newSortOrder`; a rename keeps its position.
 */
export function SectionFormDialog({
  deckKey,
  section,
  newSortOrder,
  onCreatedAction,
  onCloseAction,
}: {
  deckKey: string;
  section: StudySectionDoc | null;
  newSortOrder: number;
  /** Called with the key of a section that was just made, so the screen can select it. Not called for a rename. */
  onCreatedAction: (sectionKey: string) => void;
  onCloseAction: () => void;
}) {
  const { addSection, renameSection } = useSectionAuthoring();
  const [title, setTitle] = useState(section?.title ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const canSubmit = title.trim() !== "" && !isSaving;

  // The save reports a failure with a toast, and the dialog closes either way (see DeckFormDialog).
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setIsSaving(true);
    if (section === null) {
      onCreatedAction(await addSection({ deckKey, title: title.trim(), sortOrder: newSortOrder }));
    } else {
      await renameSection({ section, title: title.trim() });
    }
    onCloseAction();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onCloseAction()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{section === null ? "Add section" : "Rename section"}</DialogTitle>
            <DialogDescription>
              {section === null
                ? "A section groups cards, such as a chapter of a book or a skill in a job description. Learners do not see sections."
                : "Renaming a section does not move its cards or affect anyone's progress."}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="section-title">Title</Label>
              <span className="text-xs text-muted-foreground">
                {title.length}/{STUDY_SECTION_TITLE_MAX_LENGTH}
              </span>
            </div>
            <Input
              id="section-title"
              value={title}
              maxLength={STUDY_SECTION_TITLE_MAX_LENGTH}
              autoFocus
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" size="sm" variant="outline" disabled={isSaving} onClick={onCloseAction}>
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {section === null ? "Add section" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
