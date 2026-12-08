"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { Button } from "@/style/components/button";
import { can } from "@/permission/can";
import { useDragReorder } from "@/lib/hooks/useDragReorder";
import type { AppState } from "@/store";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { useStudyCardRemoval } from "@/app/studyDecks/studySections/studyCards/useStudyCardRemoval";
import { useStudyCards } from "@/app/studyDecks/studySections/studyCards/useStudyCards";
import { CardFormDialog, type CardCarryOver } from "@/app/learn/admin/_components/CardFormDialog";
import { CardRemoveDialog } from "@/app/learn/admin/_components/CardRemoveDialog";
import { CardRow } from "@/app/learn/admin/_components/CardRow";
import { StoredImagesLoader } from "@/app/learn/admin/_components/StoredImagesLoader";
import { WriteCardsWithClaudeButton } from "@/app/learn/admin/_components/WriteCardsWithClaudeButton";
import { hasActiveRequest } from "@/app/learn/admin/_lib/activeRequests";

/**
 * Which card the editor is open for: a new one (`generation` makes "Save and add another" mount a
 * fresh dialog, which starts in the section and answer format the last one used), an existing one
 * by key, or none.
 */
type CardFormTarget =
  | { kind: "none" }
  | { kind: "new"; generation: number; carryOver: CardCarryOver | null }
  | { kind: "edit"; cardKey: string };

// While a card reorder is in flight the list is not draggable, so a second drop cannot be answered
// by the first one's result.
const selectIsReordering = (state: AppState) =>
  hasActiveRequest({ activeRequests: state.ui.activeRequests, typePrefix: "studyCard/reorder" });

/**
 * The cards of one section, in order, with the controls to add, edit, reorder and delete them.
 * Mount it with a `key` per section, inside the `studyCards.read` gate: it loads the deck's cards
 * itself, so a deck is only fetched once someone looks at it. Write and delete controls are
 * disabled, not hidden, for a user without the capability.
 */
export function CardList({ deckKey, sectionKey }: { deckKey: string; sectionKey: string }) {
  // One array per section for the card hook's effect. It is stable while this component lives,
  // because the component is keyed by section.
  const [deckKeys] = useState([deckKey]);
  const { reorderCards } = useStudyCards(deckKeys);
  const { startRemoval } = useStudyCardRemoval();
  const sectionByKey = useSelector(studySectionSelect.docByKey);
  const cardsBySectionKey = useSelector(studyCardSelect.docsBySectionKey);
  const loadedDeckKeys = useSelector(studyCardSelect.loadedDeckKeys);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const isReordering = useSelector(selectIsReordering);
  const [formTarget, setFormTarget] = useState<CardFormTarget>({ kind: "none" });

  const canWrite = allows(can.studyCards.write);
  const canDelete = allows(can.studyCards.delete);
  const cards = cardsBySectionKey.get(sectionKey) ?? [];
  const cardByKey = new Map(cards.map((card) => [card.cardKey, card] as const));
  const isLoaded = loadedDeckKeys.includes(deckKey);
  const editedCard = formTarget.kind === "edit" ? (cardByKey.get(formTarget.cardKey) ?? null) : null;

  // The new order is already in the store when this is called (the reorder thunk's pending case),
  // so the list does not snap back while the server works.
  const { displayedKeys, draggingKey, handlersFor } = useDragReorder({
    keys: cards.map((card) => card.cardKey),
    isEnabled: canWrite && !isReordering,
    commitOrderAction: (cardKeys) => void reorderCards({ sectionKey, cardKeys }),
  });

  return (
    <section className="flex flex-col gap-3">
      {/* The pictures' sizes, so thumbnails and the editor can show them. */}
      <StoredImagesLoader />
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-xl font-bold">Cards in {sectionByKey.get(sectionKey)?.title ?? ""}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <WriteCardsWithClaudeButton deckKey={deckKey} sectionKey={sectionKey} />
          <Button
            size="sm"
            disabled={!canWrite}
            onClick={() => setFormTarget({ kind: "new", generation: 0, carryOver: null })}
          >
            <Plus />
            New card
          </Button>
        </div>
      </div>

      {!isLoaded && <p className="text-sm text-muted-foreground">Loading cards...</p>}
      {isLoaded && cards.length === 0 && (
        <p className="text-sm text-muted-foreground">This section has no cards yet. Add the first one.</p>
      )}

      <ul className="flex flex-col gap-2">
        {displayedKeys.map((cardKey) => {
          const card = cardByKey.get(cardKey);
          if (card === undefined) return null;
          return (
            <CardRow
              key={cardKey}
              card={card}
              canWrite={canWrite}
              canDelete={canDelete}
              isDraggable={canWrite && !isReordering}
              isDragging={draggingKey === cardKey}
              onEditAction={() => setFormTarget({ kind: "edit", cardKey })}
              onDeleteAction={() => startRemoval(cardKey)}
              {...handlersFor(cardKey)}
            />
          );
        })}
      </ul>

      {/* Keyed by what it is for, so the fields start fresh for each card instead of syncing from props. */}
      {formTarget.kind === "new" && (
        <CardFormDialog
          key={`new-${formTarget.generation}`}
          deckKey={deckKey}
          card={null}
          initialSectionKey={formTarget.carryOver?.sectionKey ?? sectionKey}
          initialFormat={formTarget.carryOver?.format ?? "text"}
          onAddAnotherAction={(carryOver) =>
            setFormTarget({ kind: "new", generation: formTarget.generation + 1, carryOver })
          }
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
      {editedCard !== null && (
        <CardFormDialog
          key={editedCard.cardKey}
          deckKey={deckKey}
          card={editedCard}
          initialSectionKey={editedCard.sectionKey}
          initialFormat={editedCard.answer.format}
          onAddAnotherAction={() => setFormTarget({ kind: "none" })}
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
      <CardRemoveDialog />
    </section>
  );
}
