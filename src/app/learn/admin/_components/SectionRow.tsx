"use client";

import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { cn } from "@/style/utils";
import type { DragRowHandlers } from "@/lib/hooks/useDragReorder";
import type { StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";

/**
 * One section in the list: its title, card count and the controls on it. A section with open learner
 * reports among its cards is tinted (`hasOpenComplaints`), so a problem can be found from the list
 * without opening each section. It only reports what the manager asked for. Every control is
 * disabled, not hidden, when its capability is missing. The row is dragged by anywhere on it to
 * reorder (`isDraggable` is false without `studyDecks.write`, or while a reorder is in flight), and
 * the drag handlers come from `useDragReorder`.
 */
export function SectionRow({
  section,
  cardCount,
  hasOpenComplaints,
  canWrite,
  canDelete,
  isDraggable,
  isDragging,
  isSelected,
  onSelectAction,
  onRenameAction,
  onDeleteAction,
  onDragStartAction,
  onDragOverAction,
  onDropAction,
  onDragEndAction,
}: {
  section: StudySectionDoc;
  cardCount: number;
  hasOpenComplaints: boolean;
  canWrite: boolean;
  canDelete: boolean;
  isDraggable: boolean;
  isDragging: boolean;
  isSelected: boolean;
  onSelectAction: () => void;
  onRenameAction: () => void;
  onDeleteAction: () => void;
} & DragRowHandlers) {
  return (
    <li
      draggable={isDraggable}
      onDragStart={onDragStartAction}
      onDragOver={onDragOverAction}
      onDrop={onDropAction}
      onDragEnd={onDragEndAction}
      className={cn(
        "flex items-center justify-between gap-3 rounded-md border p-3",
        // The selection stays visible through its border, so a flagged row that is selected is still readable.
        hasOpenComplaints ? "bg-destructive/20" : isSelected ? "bg-primary/10" : "bg-card",
        isSelected ? "border-primary" : "border-border",
        isDraggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-50",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <GripVertical
          className={cn("h-4 w-4 shrink-0 text-muted-foreground/40", !isDraggable && "invisible")}
        />
        <button
          type="button"
          aria-pressed={isSelected}
          className="flex min-w-0 items-center gap-2 text-left"
          onClick={onSelectAction}
        >
          <span className="truncate font-medium">{section.title}</span>
          <Badge variant="accent" intensity="soft">
            {cardCount === 1 ? "1 card" : `${cardCount} cards`}
          </Badge>
        </button>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          size="icon"
          variant="primary"
          intensity="ghost"
          aria-label={`Rename ${section.title}`}
          disabled={!canWrite}
          onClick={onRenameAction}
        >
          <Pencil />
        </Button>
        <Button
          size="icon"
          variant="destructive"
          intensity="ghost"
          aria-label={`Delete ${section.title}`}
          disabled={!canDelete}
          onClick={onDeleteAction}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}
