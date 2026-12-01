import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { StoredImageWorkspace } from "@/app/storedImage/_components/StoredImageWorkspace";
import { can } from "@/permission/can";

export default function StoredImagePage() {
  return (
    <GatedPanel requirement={can.storedImage.read}>
      <StoredImageWorkspace />
    </GatedPanel>
  );
}
