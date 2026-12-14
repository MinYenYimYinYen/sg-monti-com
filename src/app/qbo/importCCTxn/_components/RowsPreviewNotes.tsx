"use client";

import { AlertTriangle } from "lucide-react";
import { formatCents } from "@/app/qbo/importCCTxn/_lib/importFileUtils";
import { RowsPreview } from "@/app/qbo/importCCTxn/types/ImportRowTypes";

/**
 * Everything a run preview says besides its totals: what will be dismissed, what is unconfirmed,
 * what waits, what is stuck, the warnings, and the rows that will not be posted and why.
 */
export function RowsPreviewNotes({
  preview,
  dismissCount,
}: {
  preview: RowsPreview;
  dismissCount: number;
}) {
  const { deferredCount, unconfirmedCount, warnings, blockedRows, unsettledRowCount } = preview;

  return (
    <>
      {dismissCount > 0 && (
        <p className="flex items-start gap-2 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {dismissCount} row{dismissCount === 1 ? "" : "s"} you ignored will be dismissed. They are
          kept on record, so importing the same file again will not bring them back.
        </p>
      )}

      {unconfirmedCount > 0 && (
        <p className="flex items-start gap-2 text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
          {unconfirmedCount} of these {unconfirmedCount === 1 ? "has" : "have"} a vendor filled in
          from a similar description that nobody has confirmed. They will post as shown.
        </p>
      )}

      {deferredCount > 0 && (
        <p className="text-sm text-foreground">
          {deferredCount} more ready row{deferredCount === 1 ? "" : "s"} will wait. One run posts at
          most 300. Run it again afterwards.
        </p>
      )}

      {unsettledRowCount > 0 && (
        <p className="text-sm text-foreground">
          {unsettledRowCount} row{unsettledRowCount === 1 ? " is" : "s are"} unknown or stuck
          posting and not part of this run. Look {unsettledRowCount === 1 ? "it" : "them"} up in
          QuickBooks first.
        </p>
      )}

      {warnings.length > 0 && (
        <ul className="space-y-1 text-sm text-foreground">
          {warnings.map((warning) => (
            <li key={warning.message} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
              {warning.count} row{warning.count === 1 ? "" : "s"}: {warning.message}
            </li>
          ))}
        </ul>
      )}

      {blockedRows.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-semibold text-destructive">
            {blockedRows.length} row{blockedRows.length === 1 ? "" : "s"} will not be posted
          </div>
          <ul className="max-h-48 space-y-2 overflow-y-auto text-sm">
            {blockedRows.map((blocked) => (
              <li key={blocked.rowId}>
                <span className="font-mono text-foreground">{blocked.description}</span>{" "}
                <span className="text-muted-foreground">
                  {blocked.transactionDate}, {formatCents(blocked.amountCents)}
                </span>
                <div className="text-xs text-destructive">{blocked.problems.join(" ")}</div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
