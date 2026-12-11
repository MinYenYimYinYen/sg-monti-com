"use client";

import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { can } from "@/permission/can";
import { useStudyCardComplaints } from "@/app/studyDecks/studySections/studyCards/useStudyCardComplaints";

function LoadCardComplaints() {
  useStudyCardComplaints();
  return null;
}

// Mounted outside the popover content, which unmounts when closed, so the count on the inbox button
// stays current. A hook cannot be called conditionally, so the component that calls it sits inside
// the gate: the load only fires for a user who holds the read.
export function CardComplaintsLoader() {
  return (
    <GatedPanel requirement={can.studyCards.delete} renderNull>
      <LoadCardComplaints />
    </GatedPanel>
  );
}