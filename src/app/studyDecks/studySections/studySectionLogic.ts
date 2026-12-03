import type { SaveStudySectionParams, StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";

/**
 * True when saving `incoming` would change nothing that is stored. The save op skips the write in
 * that case so `updatedAt` only moves when the content did. `deckKey` is not compared: a section
 * never changes deck, and the op refuses a save that tries to.
 */
export function isSameSectionContent({
  stored,
  incoming,
}: {
  stored: Pick<StudySectionDoc, "title" | "sortOrder">;
  incoming: SaveStudySectionParams;
}): boolean {
  return stored.title === incoming.title && stored.sortOrder === incoming.sortOrder;
}

/**
 * The cards of a deck in the order a learner meets them: by section position, then by position
 * within the section. A learner never sees sections, only this order. A card whose section is not in
 * `sections` is left out rather than placed somewhere arbitrary (a card is deleted with its section,
 * so that only happens between two reads).
 */
export function orderCardsForStudy<Card extends { sectionKey: string; sortOrder: number }>({
  sections,
  cards,
}: {
  sections: Pick<StudySectionDoc, "sectionKey" | "sortOrder">[];
  cards: Card[];
}): Card[] {
  const sectionPositionByKey = new Map(
    [...sections]
      .sort((first, second) => first.sortOrder - second.sortOrder)
      .map((section, position) => [section.sectionKey, position] as const),
  );
  return cards
    .filter((card) => sectionPositionByKey.has(card.sectionKey))
    .sort(
      (first, second) =>
        sectionPositionByKey.get(first.sectionKey)! - sectionPositionByKey.get(second.sectionKey)! ||
        first.sortOrder - second.sortOrder,
    );
}
