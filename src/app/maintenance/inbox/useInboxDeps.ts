import { useUsers } from "@/app/auth/_hooks/useUsers";
import { useEquipment } from "@/app/equipment/equipment/useEquipment";
import { useEquipmentClasses } from "@/app/equipment/equipmentClass/useEquipmentClasses";
import { useMaintenanceIssues } from "@/app/equipment/maintenanceIssue/useMaintenanceIssues";
import { useMaintenanceRequests } from "@/app/equipment/maintenanceRequest/useMaintenanceRequests";
import { useParts } from "@/app/equipment/part/useParts";

/**
 * Loads what the inbox shares: classes, parts, equipment, requests and issues, and the users (to name
 * each request's reporter), and returns the save actions the screen needs. Called only from the
 * workspace component, inside the read gates of all five resources and `users.read` that the page
 * wraps it in. The saves for classes, equipment and parts are for
 * creating them on the fly from the issue form (`useCreateOnTheFly`).
 */
export function useInboxDeps() {
  useUsers();
  const { saveEquipmentClass } = useEquipmentClasses();
  const { savePart } = useParts();
  const { saveEquipment } = useEquipment();
  const { setRequestStatus } = useMaintenanceRequests();
  const { saveMaintenanceIssue, setIssueClosed } = useMaintenanceIssues();
  return { saveMaintenanceIssue, setIssueClosed, setRequestStatus, saveEquipmentClass, savePart, saveEquipment };
}
