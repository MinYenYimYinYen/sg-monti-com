import type { UserComplaint } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * Who made a complaint. A complaint stores only the learner's `saId`, which is their RealGreen
 * employee id, so the name comes from the employees list. A manager who cannot read employees, or a
 * learner who has since left the list, still gets a line instead of a blank.
 */
export function describeComplainant({
  complaint,
  employeeNameByEmployeeId,
}: {
  complaint: Pick<UserComplaint, "complainedBySaId">;
  employeeNameByEmployeeId: ReadonlyMap<string, string>;
}): string {
  return employeeNameByEmployeeId.get(complaint.complainedBySaId) ?? "A learner";
}

/** How many learners are waiting on a card, deck or section. */
export function describeComplaintCount(openComplaintCount: number): string {
  return openComplaintCount === 1 ? "1 report" : `${openComplaintCount} reports`;
}