"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { cn } from "@/style/utils";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { useStudyDeckRemoval } from "@/app/studyDecks/useStudyDeckRemoval";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { DeckFormDialog } from "@/app/learn/admin/_components/DeckFormDialog";

/** Which deck the form is open for: a new one, an existing one by key, or none. */
type DeckFormTarget = { kind: "none" } | { kind: "new" } | { kind: "edit"; deckKey: string };

/**
 * Every deck with its card count, and the controls to make, edit and delete one. Write controls
 * are disabled, not hidden, for a user without the capability.
 */
export function DeckList({
  selectedDeckKey,
  onSelectAction,
}: {
  selectedDeckKey: string | null;
  onSelectAction: (deckKey: string) => void;
}) {
  const decks = useSelector(studyDeckSelect.docsByTitle);
  const cardCountByDeckKey = useSelector(studyCardSelect.cardCountByDeckKey);
  const openComplaintCountByDeckKey = useSelector(studyCardSelect.openComplaintCountByDeckKey);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { startRemoval } = useStudyDeckRemoval();
  const [formTarget, setFormTarget] = useState<DeckFormTarget>({ kind: "none" });

  const canWrite = allows(can.studyDecks.write);
  const canDelete = allows(can.studyDecks.delete);
  const editedDeck =
    formTarget.kind === "edit" ? (decks.find((deck) => deck.deckKey === formTarget.deckKey) ?? null) : null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Decks</h1>
        <Button size="sm" disabled={!canWrite} onClick={() => setFormTarget({ kind: "new" })}>
          <Plus />
          New deck
        </Button>
      </div>

      {decks.length === 0 && (
        <p className="text-sm text-muted-foreground">No decks yet. Make one to start adding cards.</p>
      )}

      <ul className="flex flex-col gap-2">
        {decks.map((deck) => {
          const cardCount = cardCountByDeckKey.get(deck.deckKey) ?? 0;
          const openComplaintCount = openComplaintCountByDeckKey.get(deck.deckKey) ?? 0;
          const isSelected = deck.deckKey === selectedDeckKey;
          return (
            <li
              key={deck.deckKey}
              className={cn(
                "flex items-start justify-between gap-3 rounded-md border p-3",
                // The selection stays visible through its border, so a flagged deck that is selected is still readable.
                openComplaintCount > 0 ? "bg-destructive/20" : isSelected ? "bg-primary/10" : "bg-card",
                isSelected ? "border-primary" : "border-border",
              )}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left"
                onClick={() => onSelectAction(deck.deckKey)}
              >
                <span className="flex max-w-full items-center gap-2">
                  <span className="truncate font-medium">{deck.title}</span>
                  <Badge variant="accent" intensity="soft">
                    {cardCount === 1 ? "1 card" : `${cardCount} cards`}
                  </Badge>
                </span>
                {deck.description !== "" && (
                  <span className="line-clamp-2 text-sm text-muted-foreground">{deck.description}</span>
                )}
              </button>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  size="icon"
                  variant="primary"
                  intensity="ghost"
                  aria-label={`Edit ${deck.title}`}
                  disabled={!canWrite}
                  onClick={() => setFormTarget({ kind: "edit", deckKey: deck.deckKey })}
                >
                  <Pencil />
                </Button>
                <Button
                  size="icon"
                  variant="destructive"
                  intensity="ghost"
                  aria-label={`Delete ${deck.title}`}
                  disabled={!canDelete}
                  onClick={() => startRemoval(deck.deckKey)}
                >
                  <Trash2 />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Keyed by what it is for, so the fields start fresh for each deck instead of syncing from props. */}
      {formTarget.kind === "new" && (
        <DeckFormDialog
          key="new"
          deck={null}
          onCreatedAction={onSelectAction}
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
      {editedDeck !== null && (
        <DeckFormDialog
          key={editedDeck.deckKey}
          deck={editedDeck}
          onCreatedAction={onSelectAction}
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
    </section>
  );
}
