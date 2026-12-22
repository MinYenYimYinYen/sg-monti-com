import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { InboxWorkspace } from "@/app/maintenance/inbox/_components/InboxWorkspace";
import { can } from "@/permission/can";

/**
 * Kevin's inbox. It reads the whole equipment graph, so it needs read on all five resources, and
 * `users.read` to name each request's reporter; each has its own gate because a gate takes one
 * requirement. Saving an issue is `maintenanceIssues.write`,
 * which the form checks itself.
 */
export default function InboxPage() {
  return (
    <GatedPanel requirement={can.maintenanceRequests.read}>
      <GatedPanel requirement={can.maintenanceIssues.read}>
        <GatedPanel requirement={can.equipment.read}>
          <GatedPanel requirement={can.parts.read}>
            <GatedPanel requirement={can.equipmentClasses.read}>
              <GatedPanel requirement={can.users.read}>
                <InboxWorkspace />
              </GatedPanel>
            </GatedPanel>
          </GatedPanel>
        </GatedPanel>
      </GatedPanel>
    </GatedPanel>
  );
}
