"use client";

import { useRef } from "react";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { PDF_MAX_PAGE_BYTES } from "@/app/storedPDF/storedPdfConst";
import { formatPdfByteLength } from "@/app/storedPDF/storedPdfLogic";
import type { PdfSizeReport } from "@/app/storedPDF/StoredPdfTypes";
import { usePdfSizeCheck } from "@/app/storedPDF/usePdfSizeCheck";

/**
 * Choose a PDF and see what cutting it into one-page pieces would cost, before anything is stored.
 * Nothing leaves the browser.
 */
export function PdfSizeCheck() {
  const { state, start, cancel } = usePdfSizeCheck();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isRunning = state.phase === "reading" || state.phase === "measuring";

  return (
    <div className="flex flex-col gap-4">
      <Notice>
        <div className="flex flex-wrap items-center gap-3">
          <span>
            Choose a PDF to see how big it would be stored one page at a time. Nothing is uploaded or saved.
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void start(file);
              event.target.value = "";
            }}
          />
          <Button
            size="sm"
            variant="primary"
            intensity="soft"
            disabled={isRunning}
            onClick={() => fileInputRef.current?.click()}
          >
            Choose a PDF
          </Button>
          {isRunning && (
            <Button size="sm" variant="outline" onClick={cancel}>
              Cancel
            </Button>
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          A page cut out of a PDF carries its own copy of every font and image it uses, so the pieces can
          add up to more than the original. A single page over {formatPdfByteLength(PDF_MAX_PAGE_BYTES)} cannot be
          stored.
        </p>
      </Notice>

      {state.phase === "reading" && <p className="text-sm">Reading {state.fileName}...</p>}
      {state.phase === "measuring" && (
        <p className="text-sm">
          Measuring {state.fileName}: page {state.pagesMeasured} of {state.pageCount}...
        </p>
      )}
      {state.phase === "failed" && <Notice tone="warning">{state.message}</Notice>}
      {state.phase === "done" && <PdfSizeReportView report={state.report} />}
    </div>
  );
}

function ReportRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 border-b border-border py-1 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
}

function PdfSizeReportView({ report }: { report: PdfSizeReport }) {
  const hasOversizedPages = report.oversizedPages.length > 0;

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{report.fileName}</h2>
      <dl className="max-w-xl rounded-md border border-border bg-card p-3 text-sm">
        <ReportRow label="Pages" value={String(report.pageCount)} />
        <ReportRow label="Original file" value={formatPdfByteLength(report.originalBytes)} />
        <ReportRow label="All pages stored separately" value={formatPdfByteLength(report.piecesBytes)} />
        <ReportRow label="Growth" value={`${report.growthRatio.toFixed(2)} times the original`} />
        <ReportRow
          label="Average page"
          value={formatPdfByteLength(Math.round(report.piecesBytes / Math.max(report.pageCount, 1)))}
        />
        <ReportRow
          label="Largest page"
          value={
            report.largestPage === null
              ? "none"
              : `page ${report.largestPage.pageNumber}, ${formatPdfByteLength(report.largestPage.byteLength)}`
          }
        />
        <ReportRow label="Time to cut" value={`${(report.durationMs / 1000).toFixed(1)} s`} />
      </dl>
      {hasOversizedPages ? (
        <Notice tone="warning">
          {report.oversizedPages.length} {report.oversizedPages.length === 1 ? "page is" : "pages are"} over{" "}
          {formatPdfByteLength(PDF_MAX_PAGE_BYTES)} and cannot be stored:{" "}
          {report.oversizedPages
            .map((page) => `page ${page.pageNumber} (${formatPdfByteLength(page.byteLength)})`)
            .join(", ")}
          .
        </Notice>
      ) : (
        <Notice>Every page fits within {formatPdfByteLength(PDF_MAX_PAGE_BYTES)}.</Notice>
      )}
    </div>
  );
}
