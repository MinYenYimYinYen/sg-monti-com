"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { describeWaitingComplaints } from "./cardComplaintWording";

// Only points the way. A report is resolved in the flash card editor, where the card is on screen
// beside what the learner said, so nothing here can resolve one.
export function CardComplaintsNotice({ onCloseAction }: { onCloseAction: () => void }) {
  const openComplaintCount = useSelector(studyCardSelect.openComplaintCount);

  if (openComplaintCount === 0) {
    return <p className="py-8 text-center text-sm text-muted-foreground">No flash cards have been reported.</p>;
  }

  return (
    <div className="space-y-2 rounded-md border border-border bg-card p-3 text-sm">
      <p className="font-medium text-foreground">{describeWaitingComplaints(openComplaintCount)}</p>
      <p className="text-muted-foreground">
        In Flash Cards Admin, a deck, section or card with a red background has a report from a learner. Open the
        deck, then the section, then the flagged card: its flag button shows what was said and lets you mark it
        resolved.
      </p>
      <Link href="/learn/admin" onClick={onCloseAction} className="inline-block text-primary underline underline-offset-2">
        Open Flash Cards Admin
      </Link>
    </div>
  );
}