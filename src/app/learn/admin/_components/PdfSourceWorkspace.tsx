"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { StoredPdfRemoveDialog } from "@/app/storedPDF/_components/StoredPdfRemoveDialog";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfs } from "@/app/storedPDF/useStoredPdfs";
import { PdfSourceDetail } from "@/app/learn/admin/_components/PdfSourceDetail";
import { PdfSourceList } from "@/app/learn/admin/_components/PdfSourceList";
import { PdfSourceNew } from "@/app/learn/admin/_components/PdfSourceNew";
import { resolveSelection, type PdfSourceSelection } from "@/app/learn/admin/_lib/pdfSourceLogic";

/**
 * The PDF Source screen: stored PDFs on the left, and on the right either the upload form, or the
 * selected PDF with its resume, delete and page viewer. Each column scrolls on its own, because the
 * root layout clips overflow. This is the one place that loads the list (`useStoredPdfs`), inside
 * the `storedPdf.read` gate the page wraps it in.
 *
 * The selection is only what the manager is looking at, so it stays local. A PDF that is gone
 * (deleted) is not found, and the right panel asks for a selection again.
 */
export function PdfSourceWorkspace() {
  useStoredPdfs();
  const docByKey = useSelector(storedPdfSelect.docByKey);
  const [chosen, setChosen] = useState<PdfSourceSelection>({ kind: "none" });

  const selection = resolveSelection({ selection: chosen, docByKey });

  return (
    <div className="flex h-full min-h-0">
      <div className="h-full w-80 shrink-0 overflow-y-auto border-r border-border">
        <div className="p-6">
          <PdfSourceList selection={selection} onSelectAction={setChosen} />
        </div>
      </div>
      <div className="h-full min-w-0 flex-1 overflow-y-auto">
        {selection.kind === "none" && (
          <p className="p-6 text-sm text-muted-foreground">Select a PDF, or upload a new one.</p>
        )}
        {selection.kind === "new" && (
          <PdfSourceNew onOpenAction={(pdfKey) => setChosen({ kind: "pdf", pdfKey })} />
        )}
        {selection.kind === "pdf" && <PdfSourceDetail key={selection.pdfKey} pdfKey={selection.pdfKey} />}
      </div>
      <StoredPdfRemoveDialog />
    </div>
  );
}
