"use client";

import { Flag } from "lucide-react";
import { Button } from "@/style/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/style/components/popover";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { ComplaintDetails } from "@/app/learn/admin/_components/ComplaintDetails";
import { describeComplaintCount } from "@/app/learn/admin/_lib/complaintWording";

/**
 * The flag on a card row that opens what learners said about it. The row is draggable, and a button
 * inside it is not a drag start, so opening this never begins a reorder. `openComplaintCount` is
 * passed in because the row already computed it to decide whether to show this at all.
 */
export function CardComplaintsPopover({
  card,
  openComplaintCount,
}: {
  card: StudyCardDoc;
  openComplaintCount: number;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="destructive"
          intensity="soft"
          className="h-7 gap-1 px-2 text-xs"
          aria-label={`${describeComplaintCount(openComplaintCount)} on this card`}
        >
          <Flag className="h-3.5 w-3.5" />
          {openComplaintCount}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <ComplaintDetails card={card} />
      </PopoverContent>
    </Popover>
  );
}