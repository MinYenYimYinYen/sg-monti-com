import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { AssignmentsWorkspace } from "@/app/learn/admin/_components/AssignmentsWorkspace";
import { can } from "@/permission/can";

/**
 * Assigning needs three reads: the assignments themselves, the users, and the employees a user is
 * joined to. They are nested so a manager missing one is told the screen is closed, rather than
 * shown an empty list that looks like there is nobody to assign.
 */
export default function LearnAdminAssignmentsPage() {
  return (
    <GatedPanel requirement={can.deckAssignments.read}>
      <GatedPanel requirement={can.users.read}>
        <GatedPanel requirement={can.employees.read}>
          <AssignmentsWorkspace />
        </GatedPanel>
      </GatedPanel>
    </GatedPanel>
  );
}
