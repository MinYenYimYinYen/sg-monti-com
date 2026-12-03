"use client";

import { Label } from "@/style/components/label";
import { RadioGroup, RadioGroupItem } from "@/style/components/radio-group";
import {
  CARD_ANSWER_FORMATS,
  CARD_ANSWER_TEXT_MAX_CHARS,
  CARD_LIST_ENTRY_MAX_CHARS,
  CARD_LIST_MAX_ENTRIES,
} from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import { LineListEditor } from "@/app/learn/admin/_components/LineListEditor";
import { TextAreaField } from "@/app/learn/admin/_components/TextAreaField";
import {
  findAnswerProblem,
  parseAnswerFormat,
  switchAnswerFormat,
  type AnswerDraft,
} from "@/app/learn/admin/_lib/cardAnswerDraft";
import { answerFormatLabel } from "@/app/learn/admin/_lib/cardWording";

/**
 * The answer half of the card editor: a switch between text, list and steps, and the editor for the
 * chosen one. Switching converts what is there (text to lines, lines to text) instead of clearing
 * it, so a manager who picked the wrong format loses nothing. Generic over the draft, so it can
 * sit inside the whole card draft without knowing the other fields.
 */
export function AnswerEditor<Draft extends AnswerDraft>({
  draft,
  onChangeAction,
}: {
  draft: Draft;
  onChangeAction: (draft: Draft) => void;
}) {
  const problem = findAnswerProblem(draft);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label>Answer</Label>
        <RadioGroup
          variant="button-group"
          value={draft.format}
          onValueChange={(value) => {
            const format = parseAnswerFormat(value);
            if (format !== null) onChangeAction(switchAnswerFormat({ draft, format }));
          }}
        >
          {CARD_ANSWER_FORMATS.map((format) => (
            <RadioGroupItem key={format} value={format}>
              {answerFormatLabel(format)}
            </RadioGroupItem>
          ))}
        </RadioGroup>
      </div>

      {draft.format === "text" ? (
        <TextAreaField
          id="card-answer"
          label="Text"
          value={draft.answerText}
          maxLength={CARD_ANSWER_TEXT_MAX_CHARS}
          rows={5}
          onChangeAction={(answerText) => onChangeAction({ ...draft, answerText })}
        />
      ) : (
        <LineListEditor
          lines={draft.answerLines}
          isNumbered={draft.format === "steps"}
          maxLines={CARD_LIST_MAX_ENTRIES}
          maxLineChars={CARD_LIST_ENTRY_MAX_CHARS}
          onChangeAction={(answerLines) => onChangeAction({ ...draft, answerLines })}
        />
      )}

      {problem !== null && <p className="text-sm text-destructive">{problem}</p>}
    </div>
  );
}
