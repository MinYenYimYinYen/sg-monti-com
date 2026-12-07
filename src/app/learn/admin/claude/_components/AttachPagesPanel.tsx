"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { X } from "lucide-react";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/style/components/select";
import type { PageReferenceBlock } from "@/app/anthropic/AnthropicTypes";
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { findAttachProblem } from "@/app/learn/admin/claude/claudeCardsLogic";

/**
 * Picks a stored PDF and a page range and queues it. The queued range goes into the next prompt as a
 * page reference, the block a `showPages` tool call will leave once piece 5 builds it. Nothing is read
 * here: the route reads the pages when the prompt is sent.
 */
export function AttachPagesPanel({
  queuedReferences,
  disabled,
  onAttachAction,
  onRemoveAction,
}: {
  queuedReferences: PageReferenceBlock[];
  disabled: boolean;
  onAttachAction: (reference: PageReferenceBlock) => void;
  onRemoveAction: (index: number) => void;
}) {
  const docs = useSelector(storedPdfSelect.docs);
  const docByKey = useSelector(storedPdfSelect.docByKey);
  const [pdfKey, setPdfKey] = useState("");
  const [firstText, setFirstText] = useState("1");
  const [lastText, setLastText] = useState("1");

  const doc = docByKey.get(pdfKey);
  const firstPage = Number(firstText);
  const lastPage = Number(lastText);
  const problem = findAttachProblem({ doc, firstPage, lastPage });

  function attach() {
    if (problem !== null) return;
    onAttachAction({ type: "pageReference", pdfKey, firstPage, lastPage });
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Pages for the next prompt</h2>
      <Select value={pdfKey} onValueChange={setPdfKey}>
        <SelectTrigger>
          <SelectValue placeholder="Choose a stored PDF" />
        </SelectTrigger>
        <SelectContent>
          {docs
            .filter((pdf) => pdf.status === "complete")
            .map((pdf) => (
              <SelectItem key={pdf.pdfKey} value={pdf.pdfKey}>
                {pdf.fileName} ({pdf.pageCount} pages)
              </SelectItem>
            ))}
        </SelectContent>
      </Select>
      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-1">
          <Label htmlFor="claude-cards-first-page">From page</Label>
          <Input
            id="claude-cards-first-page"
            type="number"
            min={1}
            value={firstText}
            onChange={(event) => setFirstText(event.target.value)}
            className="w-24"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="claude-cards-last-page">To page</Label>
          <Input
            id="claude-cards-last-page"
            type="number"
            min={1}
            value={lastText}
            onChange={(event) => setLastText(event.target.value)}
            className="w-24"
          />
        </div>
        <Button size="sm" onClick={attach} disabled={disabled || problem !== null}>
          Attach
        </Button>
      </div>
      {problem !== null && pdfKey !== "" ? <p className="text-xs text-muted-foreground">{problem}</p> : null}
      {queuedReferences.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nothing attached. The next prompt goes without pages.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {queuedReferences.map((reference, index) => (
            <li
              key={`${reference.pdfKey}:${reference.firstPage}:${reference.lastPage}:${index}`}
              className="flex items-center justify-between gap-2 rounded-md bg-accent/10 px-2 py-1 text-xs"
            >
              <span className="min-w-0 truncate">
                {docByKey.get(reference.pdfKey)?.fileName ?? "A PDF"}, pages {reference.firstPage} to {reference.lastPage}
              </span>
              <Button
                variant="primary"
                intensity="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                aria-label="Remove"
                disabled={disabled}
                onClick={() => onRemoveAction(index)}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
