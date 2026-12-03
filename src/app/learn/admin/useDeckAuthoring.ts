import { useStudyDecks } from "@/app/studyDecks/useStudyDecks";

/**
 * The saves behind the deck form. A new deck starts with no sections: the manager adds the first
 * one from the section column, so nothing is created that they did not ask for. A deck with no
 * sections shows "Add section", never an error.
 */
export function useDeckAuthoring() {
  const { saveDeck } = useStudyDecks();

  /**
   * Returns the new deck's key, which is minted here, so the screen can select it. If the save
   * failed there is no such deck and the screen's selection finds nothing, which shows no deck.
   */
  async function createDeck({ title, description }: { title: string; description: string }) {
    const deckKey = crypto.randomUUID();
    await saveDeck({ deckKey, title, description });
    return deckKey;
  }

  async function editDeck({
    deckKey,
    title,
    description,
  }: {
    deckKey: string;
    title: string;
    description: string;
  }) {
    await saveDeck({ deckKey, title, description });
  }

  return { createDeck, editDeck };
}
