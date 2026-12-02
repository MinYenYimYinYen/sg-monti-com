"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { StoredPdf } from "@/app/storedPDF/_components/StoredPdf";
import { findRangeProblem } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";

/**
 * Shows a chapter of one stored PDF, for trying the viewer: choose the first and last page of the
 * range, press Show, and the page viewer opens on that range. Mount it with a `key` of the PDF so
 * choosing another one starts it afresh.
 */
export function StoredPdfViewer({ pdfKey, onCloseAction }: { pdfKey: string; onCloseAction: () => void }) {
  const doc = useSelector(storedPdfSelect.docByKey).get(pdfKey);
  const pageCount = doc?.pageCount ?? 0;

  const [firstText, setFirstText] = useState("1");
  const [lastText, setLastText] = useState(String(Math.min(pageCount, 5)));
  // The range on show. It changes only when Show is pressed, so typing does not restart the viewer.
  const [shown, setShown] = useState({ firstPage: 1, lastPage: Math.min(pageCount, 5) });

  if (!doc) return null;

  const firstPage = Number(firstText);
  const lastPage = Number(lastText);
  const problem = findRangeProblem({ firstPage, lastPage, pageCount });

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium">{doc.fileName}</span>
        <label className="flex items-center gap-2 text-sm">
          Chapter from page
          <Input
            type="number"
            min={1}
            max={pageCount}
            value={firstText}
            onChange={(event) => setFirstText(event.target.value)}
            className="w-24"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          to
          <Input
            type="number"
            min={1}
            max={pageCount}
            value={lastText}
            onChange={(event) => setLastText(event.target.value)}
            className="w-24"
          />
        </label>
        <span className="text-sm text-muted-foreground">of {pageCount}</span>
        <Button size="sm" variant="primary" disabled={problem !== null} onClick={() => setShown({ firstPage, lastPage })}>
          Show
        </Button>
        <Button size="sm" variant="outline" onClick={onCloseAction}>
          Close
        </Button>
      </div>
      {problem !== null && <p className="text-sm text-destructive">{problem}</p>}
      <StoredPdf
        key={`${shown.firstPage}-${shown.lastPage}`}
        pdfKey={pdfKey}
        firstPage={shown.firstPage}
        lastPage={shown.lastPage}
      />
    </div>
  );
}
