"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Label } from "@/style/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/style/components/select";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { ProgressReport } from "@/app/learn/admin/_components/ProgressReport";
import { useAssignmentsDeps } from "@/app/learn/admin/useAssignmentsDeps";

/**
 * The progress screen: pick a deck, see how each learner is doing on it. It loads the same people
 * and assignments as the Assignments tab, so rows are named through the same learner join. The page
 * scrolls as one, because the root layout clips overflow. The picked deck is only what the manager
 * is looking at, so it stays local, and a deck that is gone (deleted) is simply not offered.
 */
export function ProgressWorkspace() {
  useAssignmentsDeps();
  const decks = useSelector(studyDeckSelect.docsByTitle);
  const [chosenDeckKey, setChosenDeckKey] = useState("");

  const deckKey = decks.some((deck) => deck.deckKey === chosenDeckKey) ? chosenDeckKey : "";

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-4 p-6">
        <h1 className="text-2xl font-bold">Progress</h1>

        {decks.length === 0 ? (
          <p className="text-sm text-muted-foreground">There are no decks yet.</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            <Label>Deck</Label>
            <Select value={deckKey} onValueChange={setChosenDeckKey}>
              <SelectTrigger className="min-w-64">
                <SelectValue placeholder="Choose a deck" />
              </SelectTrigger>
              <SelectContent>
                {decks.map((deck) => (
                  <SelectItem key={deck.deckKey} value={deck.deckKey}>
                    {deck.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Keyed by deck so the load fires again, and nothing of the last deck's report lingers. */}
        {deckKey !== "" && <ProgressReport key={deckKey} deckKey={deckKey} />}
      </div>
    </div>
  );
}
