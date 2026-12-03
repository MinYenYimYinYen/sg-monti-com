"use client";

import { useSelector } from "react-redux";
import { Label } from "@/style/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/style/components/select";
import { CARD_NOTE_MAX_CHARS, CARD_PROMPT_MAX_CHARS } from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { AnswerEditor } from "@/app/learn/admin/_components/AnswerEditor";
import { PictureEditor } from "@/app/learn/admin/_components/PictureEditor";
import { TextAreaField } from "@/app/learn/admin/_components/TextAreaField";
import type { CardDraft } from "@/app/learn/admin/_lib/cardDraft";

/**
 * The fields of the card editor: the section (changing it moves the card), the prompt, the answer,
 * the picture and the note. The sections offered are the card's own deck's, in their order. Limits
 * come from the module's constants.
 */
export function CardFormFields({
  deckKey,
  card,
  draft,
  onChangeAction,
}: {
  deckKey: string;
  card: StudyCardDoc | null;
  draft: CardDraft;
  onChangeAction: (draft: CardDraft) => void;
}) {
  const sectionsByDeckKey = useSelector(studySectionSelect.docsByDeckKey);
  const sections = sectionsByDeckKey.get(deckKey) ?? [];
  const isMoving = card !== null && draft.sectionKey !== card.sectionKey;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="card-section">Section</Label>
        <Select
          variant="shadcnDefault"
          value={draft.sectionKey}
          onValueChange={(sectionKey) => onChangeAction({ ...draft, sectionKey })}
        >
          <SelectTrigger id="card-section">
            <SelectValue placeholder="Choose a section" />
          </SelectTrigger>
          <SelectContent>
            {sections.map((section) => (
              <SelectItem key={section.sectionKey} value={section.sectionKey}>
                {section.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isMoving && (
          <p className="text-xs text-muted-foreground">
            Saving moves this card to the end of the chosen section. Learner progress on it is kept.
          </p>
        )}
      </div>

      <TextAreaField
        id="card-prompt"
        label="Prompt"
        value={draft.prompt}
        maxLength={CARD_PROMPT_MAX_CHARS}
        rows={2}
        autoFocus
        onChangeAction={(prompt) => onChangeAction({ ...draft, prompt })}
      />

      <AnswerEditor draft={draft} onChangeAction={onChangeAction} />

      <PictureEditor
        imageKey={draft.imageKey}
        crop={draft.crop}
        onChangeAction={(picture) => onChangeAction({ ...draft, ...picture })}
      />

      <TextAreaField
        id="card-note"
        label="Note (optional)"
        value={draft.note}
        maxLength={CARD_NOTE_MAX_CHARS}
        rows={2}
        onChangeAction={(note) => onChangeAction({ ...draft, note })}
      />
    </>
  );
}
