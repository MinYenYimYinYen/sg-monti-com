/** The tray's headline: how many learner reports on flash cards are waiting. */
export function describeWaitingComplaints(openComplaintCount: number): string {
  return openComplaintCount === 1
    ? "1 flash card report is waiting."
    : `${openComplaintCount} flash card reports are waiting.`;
}