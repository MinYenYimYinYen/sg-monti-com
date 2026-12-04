import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { ProgressWorkspace } from "@/app/learn/admin/_components/ProgressWorkspace";
import { can } from "@/permission/can";

/**
 * The report is built on `studyProgress.read`. Naming the people in it also needs the assignments,
 * users and employees reads, because rows are labelled through the same learner join as the
 * Assignments tab.
 */
export default function LearnAdminProgressPage() {
  return (
    <GatedPanel requirement={can.studyProgress.read}>
      <GatedPanel requirement={can.deckAssignments.read}>
        <GatedPanel requirement={can.users.read}>
          <GatedPanel requirement={can.employees.read}>
            <ProgressWorkspace />
          </GatedPanel>
        </GatedPanel>
      </GatedPanel>
    </GatedPanel>
  );
}
