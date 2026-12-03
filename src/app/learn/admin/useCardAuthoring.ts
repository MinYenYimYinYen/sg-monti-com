import { useStudyCards } from "@/app/studyDecks/studySections/studyCards/useStudyCards";

// No cards are loaded here: this hook only saves. The same empty list every render keeps the card
// hook's load effect from running again.
const NO_DECK_KEYS: string[] = [];

/** The save behind the card editor. The card list loads and orders the cards itself. */
export function useCardAuthoring() {
  const { saveCard } = useStudyCards(NO_DECK_KEYS);
  return { saveCard };
}
