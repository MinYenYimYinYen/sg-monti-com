"use client";

import { useRef } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { PdfUploadProgress } from "@/app/storedPDF/_components/PdfUploadProgress";
import { isUploadBusy } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfRemoval } from "@/app/storedPDF/useStoredPdfRemoval";
import { useStoredPdfUpload } from "@/app/storedPDF/useStoredPdfUpload";
import { isRunForPdf } from "@/app/learn/admin/_lib/pdfSourceLogic";

/**
 * The top of the right panel for an upload that did not finish: continue it with the same file, or
 * delete it. Resuming sends only the pages the server lacks, and the store refuses a different
 * file with a message that names the one that was started. While this PDF's run is going, its
 * progress (with Stop) shows here in place of the choice.
 */
export function PdfSourceUnfinished({ pdfKey }: { pdfKey: string }) {
  const doc = useSelector(storedPdfSelect.docByKey).get(pdfKey);
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { resumePdf } = useStoredPdfUpload();
  const { startRemoval } = useStoredPdfRemoval();
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!doc) return null;

  const canWrite = allows(can.storedPdf.write);
  const canDelete = allows(can.storedPdf.delete);
  const isBusy = isUploadBusy(uploadRun.status);
  const isThisRunActive = isBusy && isRunForPdf({ uploadRun, doc });

  return (
    <div className="flex flex-col gap-3">
      <Notice tone="warning">
        <div className="flex flex-wrap items-center gap-3">
          <span className="min-w-0 flex-1">
            This upload did not finish. Resume it with the same file ({doc.fileName}), or delete it.
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) resumePdf({ file, pdfKey });
              event.target.value = "";
            }}
          />
          <Button size="sm" disabled={!canWrite || isBusy} onClick={() => fileInputRef.current?.click()}>
            Resume
          </Button>
          <Button
            size="sm"
            variant="destructive"
            intensity="soft"
            disabled={!canDelete || isThisRunActive}
            onClick={() => startRemoval(pdfKey)}
          >
            Delete
          </Button>
        </div>
      </Notice>
      {isRunForPdf({ uploadRun, doc }) && <PdfUploadProgress />}
    </div>
  );
}
