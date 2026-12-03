import type { CardAnswer } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

const ANSWER_FORMAT_LABELS: Record<CardAnswer["format"], string> = {
  text: "Text",
  points: "List",
  steps: "Steps",
};

/** The word a manager sees for how a card's answer is shown. */
export function answerFormatLabel(format: CardAnswer["format"]): string {
  return ANSWER_FORMAT_LABELS[format];
}
