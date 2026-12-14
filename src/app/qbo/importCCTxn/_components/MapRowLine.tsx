"use client";

import { shallowEqual, useSelector } from "react-redux";
import { AlertTriangle } from "lucide-react";
import { AppState } from "@/store";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { useImportDecision } from "@/app/qbo/importCCTxn/decisions/useImportDecision";
import { MapRowVendorPicker } from "@/app/qbo/importCCTxn/_components/MapRowVendorPicker";
import { MapRowAccountPicker } from "@/app/qbo/importCCTxn/_components/MapRowAccountPicker";
import { InferredConfirmCheckbox } from "@/app/qbo/importCCTxn/_components/InferredConfirmCheckbox";
import { SkipAlwaysCheckbox } from "@/app/qbo/importCCTxn/_components/SkipAlwaysCheckbox";
import { RowEntryInfo } from "@/app/qbo/importCCTxn/_components/RowEntryInfo";
import { TxnRowLayout } from "@/app/qbo/importCCTxn/_components/TxnRowLayout";

/**
 * One transaction on the accountant's page. Key it on rowId and pass only the id: the row reads
 * its own view from state, so a pick on a sibling updates it without the parent re-rendering. A
 * secondary background means the vendor was filled in for this row and nobody has confirmed it. A
 * green check means the row is ready. Ignoring a row is session only and disables its inputs.
 */
export function MapRowLine({ rowId }: { rowId: string }) {
  const row = useSelector((state: AppState) => importDecisionSelect.pendingRow(state, rowId));
  const view = useSelector(
    (state: AppState) => importDecisionSelect.rowView(state, rowId),
    shallowEqual,
  );
  const { setRowIgnored, setFlagResolved, setAlwaysSkip } = useImportDecision();

  if (!row || !view) return null;

  const restore = () => {
    // A row ignored by an "Always?" tick is released by clearing the tick too.
    if (view.isAlwaysSkip) setAlwaysSkip({ merchantKey: view.merchantKey, isAlwaysSkip: false });
    setRowIgnored({ rowId, isIgnored: false });
  };

  return (
    <TxnRowLayout
      row={row}
      isReady={view.isReady}
      needsConfirmation={view.needsConfirmation}
      isIgnored={view.isIgnored}
      vendorSlot={<MapRowVendorPicker rowId={rowId} />}
      accountSlot={<MapRowAccountPicker rowId={rowId} />}
      actionSlot={
        view.isIgnored ? (
          <div className="flex items-center gap-2">
            <Badge variant="secondary" intensity="soft">
              {view.ignoreSource === "rule" ? "Always skipped" : "Ignored"}
            </Badge>
            <Button variant="primary" intensity="soft" size="sm" onClick={restore}>
              Restore
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {(view.hasOpenFlag || view.isFlagResolved) && (
              <Button
                variant="primary"
                intensity={view.isFlagResolved ? "soft" : "solid"}
                size="sm"
                disabled={!view.isFlagResolved && !view.canResolveFlag}
                title={
                  view.canResolveFlag || view.isFlagResolved
                    ? undefined
                    : "Choose a vendor and an expense account first."
                }
                onClick={() => setFlagResolved({ rowId, isResolved: !view.isFlagResolved })}
              >
                {view.isFlagResolved ? "Undo resolve" : "Resolve"}
              </Button>
            )}
            <Button
              variant="destructive"
              intensity="soft"
              size="sm"
              onClick={() => setRowIgnored({ rowId, isIgnored: true })}
            >
              Ignore
            </Button>
          </div>
        )
      }
      notesSlot={
        <>
          <SkipAlwaysCheckbox rowId={rowId} />
          <InferredConfirmCheckbox rowId={rowId} />
          <RowEntryInfo row={row} isResolved={view.isFlagResolved} />
          {row.status === "failed" && (
            <span className="inline-flex items-center gap-1 text-xs text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Failed last time{row.postMessage ? `: ${row.postMessage}` : "."} It can be posted again.
            </span>
          )}
          {view.replacesStoredVendor && (
            <span className="inline-flex items-center gap-1 text-xs text-secondary">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Replaces the vendor saved for this merchant. Its other transactions will change too.
            </span>
          )}
          {view.problem && <span className="text-xs text-destructive">{view.problem}</span>}
        </>
      }
    />
  );
}
