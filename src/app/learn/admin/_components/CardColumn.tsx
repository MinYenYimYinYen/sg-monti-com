"use client";

import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { CardList } from "@/app/learn/admin/_components/CardList";
import { can } from "@/permission/can";

/**
 * The right-hand column: the cards of the selected section. It adds the `studyCards.read` gate the
 * layout does not hold, so a user who can read decks but not cards sees a notice here instead of a
 * refused load. A deck with no sections has nowhere to put a card, so it says so.
 */
export function CardColumn({
  deckKey,
  selectedSectionKey,
  hasSections,
}: {
  deckKey: string;
  selectedSectionKey: string | null;
  hasSections: boolean;
}) {
  if (!hasSections) {
    return <p className="text-sm text-muted-foreground">Add a section first. Every card belongs to one.</p>;
  }
  if (selectedSectionKey === null) {
    return <p className="text-sm text-muted-foreground">Select a section to see its cards.</p>;
  }
  return (
    <GatedPanel requirement={can.studyCards.read}>
      {/* Keyed by section so the card list starts fresh (no open editor) for each section. */}
      <CardList key={selectedSectionKey} deckKey={deckKey} sectionKey={selectedSectionKey} />
    </GatedPanel>
  );
}
