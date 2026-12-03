import { useStudySections } from "@/app/studyDecks/studySections/useStudySections";
import type { StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";

// No sections are loaded here: this hook only saves. The same empty list every render keeps the
// section hook's load effect from running again.
const NO_DECK_KEYS: string[] = [];

/** The saves behind the section form: a new section at the end of its deck, and a rename. */
export function useSectionAuthoring() {
  const { saveSection } = useStudySections(NO_DECK_KEYS);

  /**
   * `sortOrder` is the position at the end of the deck's current sections (see `nextSortOrder`).
   * Returns the new section's key, which is minted here, so the screen can select it. If the save
   * failed there is no such section and the screen's selection finds nothing.
   */
  async function addSection({ deckKey, title, sortOrder }: { deckKey: string; title: string; sortOrder: number }) {
    const sectionKey = crypto.randomUUID();
    await saveSection({ sectionKey, deckKey, title, sortOrder });
    return sectionKey;
  }

  /** Keeps the section's position: a rename must not reorder anything. */
  async function renameSection({ section, title }: { section: StudySectionDoc; title: string }) {
    await saveSection({ sectionKey: section.sectionKey, deckKey: section.deckKey, title, sortOrder: section.sortOrder });
  }

  return { addSection, renameSection };
}
