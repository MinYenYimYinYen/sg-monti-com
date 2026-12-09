"use client";

import { useSelector } from "react-redux";
import { Trash2 } from "lucide-react";
import { Button } from "@/style/components/button";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { StoredPdf } from "@/app/storedPDF/_components/StoredPdf";
import { PdfUploadProgress } from "@/app/storedPDF/_components/PdfUploadProgress";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfRemoval } from "@/app/storedPDF/useStoredPdfRemoval";
import { PdfSourceUnfinished } from "@/app/learn/admin/_components/PdfSourceUnfinished";
import { describePdfSize, describeUploadDate, isRunForPdf } from "@/app/learn/admin/_lib/pdfSourceLogic";

/**
 * One stored PDF. An unfinished upload shows the resume-or-delete choice at the top, with nothing
 * to read below it, because its pages are not all stored. A complete PDF shows its details, a
 * Delete button, and the page viewer over every page. Mount it with a `key` of the PDF so the
 * viewer starts on page 1 for each.
 */
export function PdfSourceDetail({ pdfKey }: { pdfKey: string }) {
  const doc = useSelector(storedPdfSelect.docByKey).get(pdfKey);
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { startRemoval } = useStoredPdfRemoval();

  if (!doc) return null;

  const canDelete = allows(can.storedPdf.delete);
  const uploadedOn = describeUploadDate(doc.createdAt);

  return (
    <section className="flex flex-col gap-4 p-6">
      {doc.status === "uploading" && <PdfSourceUnfinished pdfKey={pdfKey} />}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-xl font-bold">{doc.fileName}</h2>
          <p className="text-sm text-muted-foreground">
            {describePdfSize(doc)}
            {uploadedOn !== "" && `, uploaded ${uploadedOn}`}
          </p>
        </div>
        {doc.status === "complete" && (
          <Button
            size="sm"
            variant="destructive"
            intensity="soft"
            disabled={!canDelete}
            onClick={() => startRemoval(pdfKey)}
          >
            <Trash2 />
            Delete
          </Button>
        )}
      </div>

      {/* A resume that just finished leaves its outcome here, since the unfinished banner is gone. */}
      {doc.status === "complete" && isRunForPdf({ uploadRun, doc }) && <PdfUploadProgress />}

      {doc.status === "complete" && <StoredPdf pdfKey={pdfKey} firstPage={1} lastPage={doc.pageCount} />}
    </section>
  );
}
