"use client";

import { useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { StoredPdfRemoveDialog } from "@/app/storedPDF/_components/StoredPdfRemoveDialog";
import { StoredPdfViewer } from "@/app/storedPDF/_components/StoredPdfViewer";
import { formatPdfByteLength, isUploadBusy } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfRemoval } from "@/app/storedPDF/useStoredPdfRemoval";
import { useStoredPdfUpload } from "@/app/storedPDF/useStoredPdfUpload";

/** Every stored PDF, newest first. An unfinished upload shows as such and can be continued or deleted. */
export function StoredPdfList() {
  const docs = useSelector(storedPdfSelect.docs);
  const docByKey = useSelector(storedPdfSelect.docByKey);
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const canWrite = allows(can.storedPdf.write);
  const canDelete = allows(can.storedPdf.delete);
  const { resumePdf } = useStoredPdfUpload();
  const { startRemoval } = useStoredPdfRemoval();
  const resumeInputRef = useRef<HTMLInputElement>(null);
  // The row whose Resume button opened the file chooser. A ref, because it is read only by the
  // chooser's change event, never during render.
  const resumeKeyRef = useRef<string | null>(null);
  const [viewedPdfKey, setViewedPdfKey] = useState<string | null>(null);
  const newestFirst = [...docs].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const isBusy = isUploadBusy(uploadRun.status);

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">Stored PDFs ({docs.length})</h2>
      <input
        ref={resumeInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          const pdfKey = resumeKeyRef.current;
          if (file && pdfKey !== null) resumePdf({ file, pdfKey });
          resumeKeyRef.current = null;
          event.target.value = "";
        }}
      />
      {docs.length === 0 ? (
        <p className="text-sm text-muted-foreground">No PDFs are stored yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {newestFirst.map((doc) => (
            <li
              key={doc.pdfKey}
              className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
                <span className="truncate font-medium">{doc.fileName}</span>
                <span className="text-xs text-muted-foreground">
                  {doc.pageCount} pages
                  {doc.status === "complete" ? `, ${formatPdfByteLength(doc.byteLength)}` : ""}
                </span>
                {doc.status === "uploading" && (
                  <span className="text-xs text-destructive">
                    Unfinished upload. Resume it with the same file, or delete it.
                  </span>
                )}
                <span className="truncate text-xs text-muted-foreground">{doc.pdfKey}</span>
              </div>
              <div className="flex gap-2">
                {doc.status === "complete" && (
                  <Button
                    size="sm"
                    variant="primary"
                    intensity="soft"
                    onClick={() => setViewedPdfKey(doc.pdfKey)}
                  >
                    View pages
                  </Button>
                )}
                {doc.status === "uploading" && (
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!canWrite || isBusy}
                    onClick={() => {
                      resumeKeyRef.current = doc.pdfKey;
                      resumeInputRef.current?.click();
                    }}
                  >
                    Resume
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="destructive"
                  intensity="soft"
                  disabled={!canDelete || (isBusy && uploadRun.pdfKey === doc.pdfKey)}
                  onClick={() => startRemoval(doc.pdfKey)}
                >
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {viewedPdfKey !== null && docByKey.has(viewedPdfKey) && (
        <StoredPdfViewer key={viewedPdfKey} pdfKey={viewedPdfKey} onCloseAction={() => setViewedPdfKey(null)} />
      )}
      <StoredPdfRemoveDialog />
    </div>
  );
}
