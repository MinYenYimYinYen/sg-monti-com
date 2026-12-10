"use client";

import { useSelector } from "react-redux";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { useStudyCardComplaints } from "@/app/studyDecks/studySections/studyCards/useStudyCardComplaints";

/** Whether the user may read the cards that have complaints, which is also what the tray needs. */
export function useCanSeeCardComplaints() {
  const allows = useSelector(userCapabilitiesSelect.allows);
  return allows(can.studyCards.delete);
}

function LoadCardComplaints() {
  useStudyCardComplaints();
  return null;
}

// Mounted outside the popover content, which unmounts when closed, so the count on the inbox button
// stays current. The load hook is only ever called for a user who holds the read.
export function CardComplaintsLoader() {
  return useCanSeeCardComplaints() ? <LoadCardComplaints /> : null;
}