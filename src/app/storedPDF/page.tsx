import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { StoredPdfWorkspace } from "@/app/storedPDF/_components/StoredPdfWorkspace";
import { can } from "@/permission/can";

export default function StoredPdfPage() {
  return (
    <GatedPanel requirement={can.storedPdf.read}>
      <StoredPdfWorkspace />
    </GatedPanel>
  );
}
