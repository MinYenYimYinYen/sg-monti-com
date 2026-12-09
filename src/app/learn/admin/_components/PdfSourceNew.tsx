"use client";

import { useRef } from "react";
import { useSelector } from "react-redux";
import { Upload } from "lucide-react";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { PdfUploadProgress } from "@/app/storedPDF/_components/PdfUploadProgress";
import { isUploadBusy } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfUpload } from "@/app/storedPDF/useStoredPdfUpload";

/**
 * Adding a PDF: choose the file, watch it stored a page at a time, then open it. The upload runs in
 * the store, so it carries on if the manager looks at another PDF meanwhile.
 */
export function PdfSourceNew({ onOpenAction }: { onOpenAction: (pdfKey: string) => void }) {
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { uploadPdf } = useStoredPdfUpload();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canWrite = allows(can.storedPdf.write);
  const isBusy = isUploadBusy(uploadRun.status);
  const finishedKey = uploadRun.status === "finished" ? uploadRun.pdfKey : null;

  return (
    <section className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-xl font-bold">Upload a PDF</h2>
        <p className="text-sm text-muted-foreground">
          The file is stored one page at a time. A large file takes a few minutes.
        </p>
      </div>

      {!canWrite && <Notice>You can look at stored PDFs, but you need write access to add one.</Notice>}

      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) uploadPdf(file);
            event.target.value = "";
          }}
        />
        <Button disabled={!canWrite || isBusy} onClick={() => fileInputRef.current?.click()}>
          <Upload />
          Choose a PDF
        </Button>
      </div>

      <PdfUploadProgress>
        {finishedKey !== null && (
          <Button size="sm" onClick={() => onOpenAction(finishedKey)}>
            Open it
          </Button>
        )}
      </PdfUploadProgress>
    </section>
  );
}
