"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { DeckDetail } from "@/app/learn/admin/_components/DeckDetail";
import { DeckList } from "@/app/learn/admin/_components/DeckList";
import { DeckRemoveDialog } from "@/app/learn/admin/_components/DeckRemoveDialog";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";

/**
 * The deck screen: decks on the left, then the selected deck's sections, then the cards of the
 * selected section (agTest/planning/02_deckCreationUx.md, "Screen"). Each column scrolls on its own,
 * because the root layout clips overflow.
 *
 * The selection is only what the manager is looking at, so it stays local. A deck that no longer
 * exists (deleted) is simply not found, and the other columns ask for a selection again.
 */
export function DeckWorkspace() {
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const [selectedDeckKey, setSelectedDeckKey] = useState<string | null>(null);

  const selectedDeck = selectedDeckKey === null ? null : (deckByKey.get(selectedDeckKey) ?? null);

  return (
    <div className="flex h-full min-h-0">
      <div className="h-full w-80 shrink-0 overflow-y-auto border-r border-border">
        <div className="p-6">
          <DeckList selectedDeckKey={selectedDeck?.deckKey ?? null} onSelectAction={setSelectedDeckKey} />
        </div>
      </div>
      {selectedDeck === null ? (
        <div className="h-full min-w-0 flex-1 overflow-y-auto">
          <p className="p-6 text-sm text-muted-foreground">Select a deck to see its sections and cards.</p>
        </div>
      ) : (
        // Keyed by deck so the section selection and any open form start fresh for each deck.
        <DeckDetail key={selectedDeck.deckKey} deckKey={selectedDeck.deckKey} />
      )}
      <DeckRemoveDialog />
    </div>
  );
}
