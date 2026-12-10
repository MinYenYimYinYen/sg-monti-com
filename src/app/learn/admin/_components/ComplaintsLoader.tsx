"use client";

import { useSelector } from "react-redux";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { useEmployee } from "@/app/realGreen/employee/useEmployee";
import { useStudyCardComplaints } from "@/app/studyDecks/studySections/studyCards/useStudyCardComplaints";

function LoadComplaints() {
  useStudyCardComplaints();
  return null;
}

// Employees only name the learner in a card's report popover. Without `employees.read` the reports
// still show, with the learner unnamed (see `describeComplainant`).
function LoadComplainantNames() {
  useEmployee({ autoLoad: true });
  return null;
}

/**
 * Loads the cards that have open learner complaints, which is what flags a deck or section in its
 * list. It renders nothing, and loads only for a user who holds `studyCards.delete` (the read is
 * gated by it, and a load hook takes no permission flag). The nav bar's tray loads the same list (for
 * its count only), and the stale time keeps the two from asking twice.
 */
export function ComplaintsLoader() {
  const allows = useSelector(userCapabilitiesSelect.allows);
  if (!allows(can.studyCards.delete)) return null;
  return (
    <>
      <LoadComplaints />
      {allows(can.employees.read) && <LoadComplainantNames />}
    </>
  );
}