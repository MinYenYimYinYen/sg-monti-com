import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { StudySession } from "@/app/learn/_components/StudySession";
import { can } from "@/permission/can";

type Params = { assignmentKey: string };

/**
 * The learner's study screen: the deck assigned to them, one card at a time. `studySession.read` is
 * the right to use the learner's own ops, and the server refuses an assignment that is not the
 * caller's. The `key` makes a different assignment start fresh.
 */
export default async function StudyAssignmentPage({ params }: { params: Promise<Params> }) {
  const { assignmentKey } = await params;
  return (
    <GatedPanel requirement={can.studySession.read}>
      <StudySession key={assignmentKey} assignmentKey={assignmentKey} />
    </GatedPanel>
  );
}
