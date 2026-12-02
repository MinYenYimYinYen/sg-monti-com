"use client";

import { useSelector } from "react-redux";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { PdfSizeCheck } from "@/app/storedPDF/_components/PdfSizeCheck";
import { PdfUploadPanel } from "@/app/storedPDF/_components/PdfUploadPanel";
import { StoredPdfList } from "@/app/storedPDF/_components/StoredPdfList";
import { useStoredPdfs } from "@/app/storedPDF/useStoredPdfs";

/**
 * A test surface for the stored PDF module: upload a PDF one page at a time, see what is stored, and
 * delete it. The size check is kept from before storing existed. Mounted inside the `storedPdf.read`
 * gate, so the list loads only once the gate is open.
 */
export function StoredPdfWorkspace() {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const canWrite = allows(can.storedPdf.write);
  useStoredPdfs();

  return (
    <div className="h-full overflow-y-auto">
      <div className="flex flex-col gap-6 p-6">
        <h1 className="text-2xl font-bold">Stored PDFs</h1>
        <PdfUploadPanel canWrite={canWrite} />
        <StoredPdfList />
        <PdfSizeCheck />
      </div>
    </div>
  );
}
