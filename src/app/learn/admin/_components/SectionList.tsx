"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { Button } from "@/style/components/button";
import { can } from "@/permission/can";
import { useDragReorder } from "@/lib/hooks/useDragReorder";
import { nextSortOrder } from "@/lib/primatives/typeUtils/reorderKeys";
import type { AppState } from "@/store";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { useStudySectionRemoval } from "@/app/studyDecks/studySections/useStudySectionRemoval";
import { useStudySections } from "@/app/studyDecks/studySections/useStudySections";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { SectionFormDialog } from "@/app/learn/admin/_components/SectionFormDialog";
import { SectionRemoveDialog } from "@/app/learn/admin/_components/SectionRemoveDialog";
import { SectionRow } from "@/app/learn/admin/_components/SectionRow";
import { hasActiveRequest } from "@/app/learn/admin/_lib/activeRequests";

/** Which section the form is open for: a new one, an existing one by key, or none. */
type SectionFormTarget = { kind: "none" } | { kind: "new" } | { kind: "rename"; sectionKey: string };

// While a section reorder is in flight the list is not draggable, so a second drop cannot be
// answered by the first one's result.
const selectIsReordering = (state: AppState) =>
  hasActiveRequest({ activeRequests: state.ui.activeRequests, typePrefix: "studySection/reorder" });

/**
 * The sections of one deck, in order, with a card count each, and the controls to add, rename,
 * reorder and delete them. Mount it with a `key` per deck. Loads the deck's sections itself, so a
 * deck is only fetched once someone looks at it. Sections use the deck capabilities.
 */
export function SectionList({
  deckKey,
  selectedSectionKey,
  onSelectAction,
}: {
  deckKey: string;
  selectedSectionKey: string | null;
  onSelectAction: (sectionKey: string) => void;
}) {
  // One array per deck for the section hook's effect. It is stable while this component lives,
  // because the component is keyed by deck.
  const [deckKeys] = useState([deckKey]);
  const { reorderSections } = useStudySections(deckKeys);
  const { startRemoval } = useStudySectionRemoval();
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const sectionsByDeckKey = useSelector(studySectionSelect.docsByDeckKey);
  const loadedDeckKeys = useSelector(studySectionSelect.loadedDeckKeys);
  const cardCountBySectionKey = useSelector(studyCardSelect.cardCountBySectionKey);
  const openComplaintCountBySectionKey = useSelector(studyCardSelect.openComplaintCountBySectionKey);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const isReordering = useSelector(selectIsReordering);
  const [formTarget, setFormTarget] = useState<SectionFormTarget>({ kind: "none" });

  const canWrite = allows(can.studyDecks.write);
  const canDelete = allows(can.studyDecks.delete);
  const sections = sectionsByDeckKey.get(deckKey) ?? [];
  const sectionByKey = new Map(sections.map((section) => [section.sectionKey, section] as const));
  const isLoaded = loadedDeckKeys.includes(deckKey);
  const renamedSection =
    formTarget.kind === "rename"
      ? (sections.find((section) => section.sectionKey === formTarget.sectionKey) ?? null)
      : null;

  // The new order is already in the store when this is called (the reorder thunk's pending case),
  // so the list does not snap back while the server works.
  const { displayedKeys, draggingKey, handlersFor } = useDragReorder({
    keys: sections.map((section) => section.sectionKey),
    isEnabled: canWrite && !isReordering,
    commitOrderAction: (sectionKeys) => void reorderSections({ deckKey, sectionKeys }),
  });

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="truncate text-xl font-bold">Sections of {deckByKey.get(deckKey)?.title ?? ""}</h2>
        <Button size="sm" disabled={!canWrite} onClick={() => setFormTarget({ kind: "new" })}>
          <Plus />
          Add section
        </Button>
      </div>

      {!isLoaded && <p className="text-sm text-muted-foreground">Loading sections...</p>}
      {isLoaded && sections.length === 0 && (
        <p className="text-sm text-muted-foreground">This deck has no sections yet. Add one to start adding cards.</p>
      )}

      <ul className="flex flex-col gap-2">
        {displayedKeys.map((sectionKey) => {
          const section = sectionByKey.get(sectionKey);
          if (section === undefined) return null;
          return (
            <SectionRow
              key={sectionKey}
              section={section}
              cardCount={cardCountBySectionKey.get(sectionKey) ?? 0}
              hasOpenComplaints={openComplaintCountBySectionKey.has(sectionKey)}
              canWrite={canWrite}
              canDelete={canDelete}
              isDraggable={canWrite && !isReordering}
              isDragging={draggingKey === sectionKey}
              isSelected={sectionKey === selectedSectionKey}
              onSelectAction={() => onSelectAction(sectionKey)}
              onRenameAction={() => setFormTarget({ kind: "rename", sectionKey })}
              onDeleteAction={() => startRemoval(sectionKey)}
              {...handlersFor(sectionKey)}
            />
          );
        })}
      </ul>

      {/* Keyed by what it is for, so the field starts fresh for each section instead of syncing from props. */}
      {formTarget.kind === "new" && (
        <SectionFormDialog
          key="new"
          deckKey={deckKey}
          section={null}
          newSortOrder={nextSortOrder(sections.map((section) => section.sortOrder))}
          onCreatedAction={onSelectAction}
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
      {renamedSection !== null && (
        <SectionFormDialog
          key={renamedSection.sectionKey}
          deckKey={deckKey}
          section={renamedSection}
          newSortOrder={renamedSection.sortOrder}
          onCreatedAction={onSelectAction}
          onCloseAction={() => setFormTarget({ kind: "none" })}
        />
      )}
      <SectionRemoveDialog />
    </section>
  );
}
