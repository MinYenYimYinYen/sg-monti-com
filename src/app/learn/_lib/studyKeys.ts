import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

export type StudyKeyAction = "reveal" | ReviewOutcome;

/** Elements where a key press is typing, so it must never be taken as a shortcut. */
const TYPING_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/**
 * What a key press does on the study card, or null when it does nothing. Space and Enter reveal the
 * answer, then 1 answers "I Missed" and 2 answers "I Knew It" (the buttons' left-to-right order).
 * Presses with a modifier, key repeats, and presses while typing are ignored, so a browser shortcut or
 * a held key never answers a card. A focused button handles Space and Enter itself, so those are left
 * to it, or the same press would act twice.
 */
export function studyKeyAction({
  key,
  isRevealed,
  hasModifier,
  isRepeat,
  targetTagName,
  isTargetEditable,
}: {
  key: string;
  isRevealed: boolean;
  hasModifier: boolean;
  isRepeat: boolean;
  targetTagName: string;
  isTargetEditable: boolean;
}): StudyKeyAction | null {
  if (hasModifier || isRepeat || isTargetEditable || TYPING_TAGS.has(targetTagName)) return null;
  if (!isRevealed) {
    const isRevealKey = key === " " || key === "Enter";
    return isRevealKey && targetTagName !== "BUTTON" ? "reveal" : null;
  }
  if (key === "1") return "missed";
  if (key === "2") return "knew";
  return null;
}
