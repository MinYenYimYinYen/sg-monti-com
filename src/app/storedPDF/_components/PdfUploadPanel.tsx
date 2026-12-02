"use client";

import { useRef } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { isUploadBusy } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfUpload } from "@/app/storedPDF/useStoredPdfUpload";

/** Choose a PDF to store, and watch the upload. The upload runs in the store, so it carries on if you leave the page. */
export function PdfUploadPanel({ canWrite }: { canWrite: boolean }) {
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const { uploadPdf, stopUpload, dismissUpload } = useStoredPdfUpload();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = isUploadBusy(uploadRun.status);
  const hasEnded = uploadRun.status === "finished" || uploadRun.status === "stopped" || uploadRun.status === "failed";

  return (
    <div className="flex flex-col gap-3">
      <Notice>
        <div className="flex flex-wrap items-center gap-3">
          <span>
            {canWrite
              ? "Choose a PDF to store it one page at a time. A large file takes a few minutes."
              : "You can look at stored PDFs, but you need write access to add one."}
          </span>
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
          <Button
            size="sm"
            variant="primary"
            disabled={!canWrite || isBusy}
            onClick={() => fileInputRef.current?.click()}
          >
            Upload a PDF
          </Button>
          {uploadRun.status === "uploading" && (
            <Button size="sm" variant="outline" onClick={stopUpload}>
              Stop
            </Button>
          )}
        </div>
      </Notice>

      {uploadRun.status === "preparing" && <p className="text-sm">Reading {uploadRun.fileName}...</p>}
      {(uploadRun.status === "uploading" || uploadRun.status === "stopping") && (
        <p className="text-sm">
          {uploadRun.status === "stopping" ? "Stopping after this request: " : "Storing "}
          {uploadRun.fileName}: {uploadRun.pagesStored} of {uploadRun.pageCount} pages stored...
        </p>
      )}
      {hasEnded && uploadRun.message !== null && (
        <Notice tone={uploadRun.status === "finished" ? "info" : "warning"}>
          <div className="flex flex-wrap items-center gap-3">
            <span>{uploadRun.message}</span>
            <Button size="sm" variant="outline" onClick={dismissUpload}>
              Dismiss
            </Button>
          </div>
        </Notice>
      )}
    </div>
  );
}
