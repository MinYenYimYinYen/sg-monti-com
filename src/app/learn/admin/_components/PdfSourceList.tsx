"use client";

import { useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { cn } from "@/style/utils";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { describePdfSize, sortPdfsNewestFirst, type PdfSourceSelection } from "@/app/learn/admin/_lib/pdfSourceLogic";

/**
 * Every stored PDF, newest first, with the button to add one. The key is not shown: it means
 * nothing to the people using the screen. An unfinished upload carries a badge so it is not
 * mistaken for a PDF that can be opened. Write controls are disabled, not hidden, without access.
 */
export function PdfSourceList({
  selection,
  onSelectAction,
}: {
  selection: PdfSourceSelection;
  onSelectAction: (selection: PdfSourceSelection) => void;
}) {
  const docs = useSelector(storedPdfSelect.docs);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const canWrite = allows(can.storedPdf.write);
  const pdfs = sortPdfsNewestFirst(docs);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">PDFs</h1>
        <Button size="sm" disabled={!canWrite} onClick={() => onSelectAction({ kind: "new" })}>
          <Plus />
          Upload PDF
        </Button>
      </div>

      {pdfs.length === 0 && <p className="text-sm text-muted-foreground">No PDFs are stored yet.</p>}

      <ul className="flex flex-col gap-2">
        {pdfs.map((doc) => {
          const isSelected = selection.kind === "pdf" && selection.pdfKey === doc.pdfKey;
          return (
            <li
              key={doc.pdfKey}
              className={cn(
                "rounded-md border bg-card",
                isSelected ? "border-primary bg-primary/10" : "border-border",
              )}
            >
              <button
                type="button"
                aria-pressed={isSelected}
                className="flex w-full min-w-0 flex-col items-start gap-1 p-3 text-left"
                onClick={() => onSelectAction({ kind: "pdf", pdfKey: doc.pdfKey })}
              >
                <span className="flex max-w-full items-center gap-2">
                  <span className="truncate font-medium">{doc.fileName}</span>
                  {doc.status === "uploading" && (
                    <Badge variant="destructive" intensity="soft">
                      Unfinished
                    </Badge>
                  )}
                </span>
                <span className="text-xs text-muted-foreground">{describePdfSize(doc)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
