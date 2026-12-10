"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { employeeSelect } from "@/app/realGreen/employee/employeeSelect";
import { openComplaintsOf } from "@/app/studyDecks/studySections/studyCards/studyCardLogic";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { useResolveStudyCardComplaint } from "@/app/studyDecks/studySections/studyCards/useResolveStudyCardComplaint";
import { describeComplainant } from "@/app/learn/admin/_lib/complaintWording";

/**
 * The open reports on one card: who made each, when, what they said, and a button that resolves it.
 * It reads the card as the list holds it, so a resolved report leaves it at once. Resolving needs
 * `studyCards.write`, so the button is disabled, not hidden, without it. Learners are named from the
 * employees list, which is only loaded for a manager who may read it (see `CardComplaintsLoader`).
 */
export function ComplaintDetails({ card }: { card: StudyCardDoc }) {
  const employees = useSelector(employeeSelect.employees);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { resolveComplaint } = useResolveStudyCardComplaint();

  const employeeNameByEmployeeId = new Map(employees.map((employee) => [employee.employeeId, employee.name] as const));
  const openComplaints = openComplaintsOf(card);
  const canResolve = allows(can.studyCards.write);

  return (
    <ul className="flex flex-col gap-3">
      {openComplaints.map((complaint) => (
        <li key={complaint.complainedBySaId} className="flex flex-col gap-1.5">
          <p className="text-xs text-muted-foreground">
            {describeComplainant({ complaint, employeeNameByEmployeeId })},{" "}
            {new Date(complaint.createdAt).toLocaleDateString()}
          </p>
          <p className="whitespace-pre-wrap text-sm text-foreground">{complaint.issue}</p>
          <Button
            size="sm"
            variant="outline"
            className="h-7 self-start text-xs"
            disabled={!canResolve}
            onClick={() =>
              void resolveComplaint({ cardKey: card.cardKey, complainedBySaId: complaint.complainedBySaId })
            }
          >
            Mark resolved
          </Button>
        </li>
      ))}
    </ul>
  );
}