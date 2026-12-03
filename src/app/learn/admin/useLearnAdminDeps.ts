import { useStudyDecks } from "@/app/studyDecks/useStudyDecks";
import { useStudyCardCounts } from "@/app/studyDecks/studySections/studyCards/useStudyCardCounts";

/**
 * Loads what every screen under `learn/admin` shares: the decks and how many cards each section
 * holds. Called only from `layout.tsx`, inside the `studyDecks.read` gate. A deck's sections and
 * cards are loaded by the screen that selects it, so this never asks for more than one deck needs.
 */
export function useLearnAdminDeps() {
  useStudyDecks();
  useStudyCardCounts();
}
