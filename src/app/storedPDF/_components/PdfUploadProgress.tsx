"use client";

import type { ReactNode } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfUpload } from "@/app/storedPDF/useStoredPdfUpload";

/**
 * Where the one running upload stands: reading the file, pages stored so far (with Stop), and the
 * outcome once it ends (with Dismiss). Shows nothing while idle. The run lives in the store, so this
 * can be mounted on any screen. `children` are extra actions shown beside Dismiss once the run ends,
 * such as opening the PDF that was just stored.
 */
export function PdfUploadProgress({ children }: { children?: ReactNode }) {
  const uploadRun = useSelector(storedPdfSelect.uploadRun);
  const { stopUpload, dismissUpload } = useStoredPdfUpload();

  const hasEnded = uploadRun.status === "finished" || uploadRun.status === "stopped" || uploadRun.status === "failed";

  return (
    <>
      {uploadRun.status === "preparing" && <p className="text-sm">Reading {uploadRun.fileName}...</p>}
      {(uploadRun.status === "uploading" || uploadRun.status === "stopping") && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">
            {uploadRun.status === "stopping" ? "Stopping after this request: " : "Storing "}
            {uploadRun.fileName}: {uploadRun.pagesStored} of {uploadRun.pageCount} pages stored...
          </p>
          {uploadRun.status === "uploading" && (
            <Button size="sm" variant="outline" onClick={stopUpload}>
              Stop
            </Button>
          )}
        </div>
      )}
      {hasEnded && uploadRun.message !== null && (
        <Notice tone={uploadRun.status === "finished" ? "info" : "warning"}>
          <div className="flex flex-wrap items-center gap-3">
            <span>{uploadRun.message}</span>
            {children}
            <Button size="sm" variant="outline" onClick={dismissUpload}>
              Dismiss
            </Button>
          </div>
        </Notice>
      )}
    </>
  );
}
