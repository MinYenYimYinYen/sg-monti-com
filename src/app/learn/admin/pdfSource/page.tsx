import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { PdfSourceWorkspace } from "@/app/learn/admin/_components/PdfSourceWorkspace";
import { can } from "@/permission/can";

/** Built on `storedPdf.read`. Uploading and deleting add their own checks on the controls and the server. */
export default function LearnAdminPdfSourcePage() {
  return (
    <GatedPanel requirement={can.storedPdf.read}>
      <PdfSourceWorkspace />
    </GatedPanel>
  );
}
