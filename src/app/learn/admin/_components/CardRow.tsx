"use client";

import { GripVertical, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { cn } from "@/style/utils";
import type { DragRowHandlers } from "@/lib/hooks/useDragReorder";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { openComplaintsOf } from "@/app/studyDecks/studySections/studyCards/studyCardLogic";
import { CardComplaintsPopover } from "@/app/learn/admin/_components/CardComplaintsPopover";
import { CardPicture } from "@/app/learn/admin/_components/CardPicture";
import { answerFormatLabel } from "@/app/learn/admin/_lib/cardWording";

/**
 * One card in the list: its prompt, how its answer is shown, whether it has a picture, and the
 * controls on it. It only reports what the manager asked for. Controls are disabled, not hidden,
 * when their capability is missing. Dragged by anywhere on it to reorder, with handlers from
 * `useDragReorder` (see `SectionRow`).
 *
 * A card with an open learner complaint is tinted and carries a flag that opens the reports. It
 * reads that from the card itself, so it needs nothing else loaded.
 */
export function CardRow({
  card,
  canWrite,
  canDelete,
  isDraggable,
  isDragging,
  onEditAction,
  onDeleteAction,
  onDragStartAction,
  onDragOverAction,
  onDropAction,
  onDragEndAction,
}: {
  card: StudyCardDoc;
  canWrite: boolean;
  canDelete: boolean;
  isDraggable: boolean;
  isDragging: boolean;
  onEditAction: () => void;
  onDeleteAction: () => void;
} & DragRowHandlers) {
  const openComplaintCount = openComplaintsOf(card).length;

  return (
    <li
      draggable={isDraggable}
      onDragStart={onDragStartAction}
      onDragOver={onDragOverAction}
      onDrop={onDropAction}
      onDragEnd={onDragEndAction}
      className={cn(
        "flex items-center justify-between gap-3 rounded-md border border-border p-3",
        openComplaintCount > 0 ? "bg-destructive/20" : "bg-card",
        isDraggable && "cursor-grab active:cursor-grabbing",
        isDragging && "opacity-50",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <GripVertical
          className={cn("h-4 w-4 shrink-0 text-muted-foreground/40", !isDraggable && "invisible")}
        />
        <span className="line-clamp-2 min-w-0 text-sm">{card.prompt}</span>
        <Badge variant="accent" intensity="soft" className="shrink-0">
          {answerFormatLabel(card.answer.format)}
        </Badge>
        {card.image !== null && <CardPicture image={card.image} />}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {openComplaintCount > 0 && <CardComplaintsPopover card={card} openComplaintCount={openComplaintCount} />}
        <Button
          size="icon"
          variant="primary"
          intensity="ghost"
          aria-label="Edit card"
          disabled={!canWrite}
          onClick={onEditAction}
        >
          <Pencil />
        </Button>
        <Button
          size="icon"
          variant="destructive"
          intensity="ghost"
          aria-label="Delete card"
          disabled={!canDelete}
          onClick={onDeleteAction}
        >
          <Trash2 />
        </Button>
      </div>
    </li>
  );
}
