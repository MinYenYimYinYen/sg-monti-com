"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { CardColumn } from "@/app/learn/admin/_components/CardColumn";
import { SectionList } from "@/app/learn/admin/_components/SectionList";

/**
 * The sections and cards of one deck: two columns that scroll on their own, because the root layout
 * clips overflow. Mount it with a `key` per deck, so the section selection starts fresh for each.
 *
 * The selection is only what the manager is looking at, so it stays local. It is not an effect's
 * job to keep it valid: a selection that is not one of the deck's sections (never made, or deleted)
 * falls back to the first section, and to none for a deck with no sections.
 */
export function DeckDetail({ deckKey }: { deckKey: string }) {
  const sectionsByDeckKey = useSelector(studySectionSelect.docsByDeckKey);
  const loadedDeckKeys = useSelector(studySectionSelect.loadedDeckKeys);
  const [selectedSectionKey, setSelectedSectionKey] = useState<string | null>(null);

  const sections = sectionsByDeckKey.get(deckKey) ?? [];
  const isLoaded = loadedDeckKeys.includes(deckKey);
  const effectiveSectionKey = sections.some((section) => section.sectionKey === selectedSectionKey)
    ? selectedSectionKey
    : (sections[0]?.sectionKey ?? null);

  return (
    <>
      <div className="h-full w-96 shrink-0 overflow-y-auto border-r border-border">
        <div className="p-6">
          <SectionList
            deckKey={deckKey}
            selectedSectionKey={effectiveSectionKey}
            onSelectAction={setSelectedSectionKey}
          />
        </div>
      </div>
      <div className="h-full min-w-0 flex-1 overflow-y-auto">
        <div className="p-6">
          {/* Nothing until the sections have loaded, so "Add a section first" never flashes for a deck that has some. */}
          {isLoaded && (
            <CardColumn
              deckKey={deckKey}
              selectedSectionKey={effectiveSectionKey}
              hasSections={sections.length > 0}
            />
          )}
        </div>
      </div>
    </>
  );
}
