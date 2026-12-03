import {
  CARD_ANSWER_FORMATS,
  CARD_ANSWER_TEXT_MAX_CHARS,
  CARD_LIST_ENTRY_MAX_CHARS,
  CARD_LIST_MAX_ENTRIES,
} from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import type { CardAnswer } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

export type CardAnswerFormat = CardAnswer["format"];

/**
 * The answer half of the card editor's draft. It is kept in the shape of the format being edited
 * (`answerText` for text, `answerLines` for a list or steps). The other shape is ignored on save and
 * only refilled by `switchFormat`, which converts what is there instead of clearing it.
 */
export type AnswerDraft = {
  format: CardAnswerFormat;
  answerText: string;
  answerLines: string[];
};

/** The format a string names, or null. The format switch hands over a plain string. */
export function parseAnswerFormat(value: string): CardAnswerFormat | null {
  return CARD_ANSWER_FORMATS.find((format) => format === value) ?? null;
}

/** Lines the way the server stores them: trimmed, and with the blank ones dropped. */
export function cleanLines(lines: string[]): string[] {
  return lines.map((line) => line.trim()).filter((line) => line !== "");
}

/** Text as lines, one per line of text. At least one (blank) line, so the editor has a row to type in. */
function linesFromText(text: string): string[] {
  const lines = cleanLines(text.split(/\r?\n/));
  return lines.length > 0 ? lines : [""];
}

/** `lines` with line `index` set to `value`. */
export function setLine({ lines, index, value }: { lines: string[]; index: number; value: string }): string[] {
  return lines.map((line, position) => (position === index ? value : line));
}

/** `lines` with a blank line at the end, for the next entry. */
export function addLine(lines: string[]): string[] {
  return [...lines, ""];
}

/** `lines` without line `index`. The last remaining line is kept, so the editor always has a row. */
export function removeLine({ lines, index }: { lines: string[]; index: number }): string[] {
  if (lines.length <= 1) return lines;
  return lines.filter((_, position) => position !== index);
}

/** `lines` with line `index` moved `offset` places (-1 up, 1 down), or unchanged when it would leave the list. */
export function moveLine({ lines, index, offset }: { lines: string[]; index: number; offset: number }): string[] {
  const to = index + offset;
  if (index < 0 || index >= lines.length || to < 0 || to >= lines.length) return lines;
  const moved = [...lines];
  const [line] = moved.splice(index, 1);
  moved.splice(to, 0, line);
  return moved;
}

/** What pressing Enter in a line field does. */
export type EnterOnLine = "focusNextLine" | "addLine" | "nothing";

/**
 * Enter on any line but the last moves on to the next line. Enter on the last line starts a new one,
 * unless that line is blank (a second blank line helps nobody, and the server drops blank lines) or
 * the list is full.
 */
export function whatEnterDoes({
  lines,
  index,
  maxLines,
}: {
  lines: string[];
  index: number;
  maxLines: number;
}): EnterOnLine {
  if (index < 0 || index >= lines.length) return "nothing";
  if (index < lines.length - 1) return "focusNextLine";
  if (lines[index].trim() === "" || lines.length >= maxLines) return "nothing";
  return "addLine";
}

/** An empty answer in `format`. */
export function emptyAnswerDraft(format: CardAnswerFormat): AnswerDraft {
  return { format, answerText: "", answerLines: [""] };
}

/** A saved answer as a draft. */
export function answerDraftFromAnswer(answer: CardAnswer): AnswerDraft {
  switch (answer.format) {
    case "text":
      return { format: "text", answerText: answer.text, answerLines: [""] };
    case "points":
      return { format: "points", answerText: "", answerLines: answer.points };
    case "steps":
      return { format: "steps", answerText: "", answerLines: answer.steps };
  }
}

/**
 * The draft shown in another format, converting what is there: text becomes one line per line of
 * text, and lines become text one per line. A list and steps share their lines.
 */
export function switchAnswerFormat<Draft extends AnswerDraft>({
  draft,
  format,
}: {
  draft: Draft;
  format: CardAnswerFormat;
}): Draft {
  if (format === draft.format) return draft;
  if (draft.format === "text") return { ...draft, format, answerLines: linesFromText(draft.answerText) };
  if (format === "text") return { ...draft, format, answerText: cleanLines(draft.answerLines).join("\n") };
  return { ...draft, format };
}

/** The answer the draft would save. */
export function draftAnswer(draft: AnswerDraft): CardAnswer {
  switch (draft.format) {
    case "text":
      return { format: "text", text: draft.answerText.trim() };
    case "points":
      return { format: "points", points: cleanLines(draft.answerLines) };
    case "steps":
      return { format: "steps", steps: cleanLines(draft.answerLines) };
  }
}

export function hasAnswerContent(draft: AnswerDraft): boolean {
  return draft.format === "text" ? draft.answerText.trim() !== "" : cleanLines(draft.answerLines).length > 0;
}

/**
 * Why the answer cannot be saved as it stands, in words for the manager, or null. Typing is capped
 * by each field, but converting a list to text (or text to lines) is not, so this checks the limits
 * the server holds. They come from the module's constants.
 */
export function findAnswerProblem(draft: AnswerDraft): string | null {
  if (draft.format === "text") {
    return draft.answerText.trim().length > CARD_ANSWER_TEXT_MAX_CHARS
      ? `The answer can be at most ${CARD_ANSWER_TEXT_MAX_CHARS} characters. Shorten it to save.`
      : null;
  }
  const lines = cleanLines(draft.answerLines);
  if (lines.length > CARD_LIST_MAX_ENTRIES) {
    return `A list can have at most ${CARD_LIST_MAX_ENTRIES} lines. Remove some to save.`;
  }
  if (lines.some((line) => line.length > CARD_LIST_ENTRY_MAX_CHARS)) {
    return `A line can be at most ${CARD_LIST_ENTRY_MAX_CHARS} characters. Shorten it to save.`;
  }
  return null;
}
