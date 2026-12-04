import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * What a learner sees of a card: the prompt, the answer, the note and the picture. It is the part of
 * a card that `StudyCardView` draws, so a saved card and an unsaved draft in the editor both fit it,
 * and the view needs no keys, section or order.
 */
export type StudyCardFace = Pick<StudyCardDoc, "prompt" | "answer" | "note" | "image">;
