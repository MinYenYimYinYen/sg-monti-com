import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { ReportProblemForm } from "@/app/maintenance/report/_components/ReportProblemForm";
import { can } from "@/permission/can";

/** The tech's entry point: file a plain note about a problem. Only filing is needed, not reading. */
export default function ReportProblemPage() {
  return (
    <GatedPanel requirement={can.maintenanceRequests.write}>
      <ReportProblemForm />
    </GatedPanel>
  );
}
