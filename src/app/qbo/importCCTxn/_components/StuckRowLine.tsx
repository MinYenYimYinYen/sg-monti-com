"use client";

import { useSelector } from "react-redux";
import { Badge } from "@/style/components/badge";
import { Button } from "@/style/components/button";
import { AppState } from "@/store";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { useImportPost } from "@/app/qbo/importCCTxn/post/useImportPost";
import { TxnRowLayout } from "@/app/qbo/importCCTxn/_components/TxnRowLayout";

/**
 * A row that was sent to QuickBooks and not settled (`unknown`, or `posting` after a request
 * died). It may already be in the books, so it can be neither edited, ignored nor posted again:
 * the only action is to look for it in QuickBooks by its Ref no.
 */
export function StuckRowLine({ rowId }: { rowId: string }) {
  const row = useSelector((state: AppState) => importDecisionSelect.reviewRow(state, rowId));
  const mayReconcile = useSelector(userCapabilitiesSelect.allows)(can.qboExpensePostings.write);
  const { reconcileRow } = useImportPost();

  if (!row) return null;

  return (
    <TxnRowLayout
      row={row}
      isReady={false}
      vendorSlot={
        <div className="space-y-1 xl:col-span-2">
          <Badge variant="secondary" intensity="soft">
            {row.status === "posting" ? "Posting, no answer yet" : "Unknown: may be in QuickBooks"}
          </Badge>
          {row.postMessage && <p className="text-xs text-muted-foreground">{row.postMessage}</p>}
        </div>
      }
      accountSlot={null}
      actionSlot={
        <Button
          variant="primary"
          intensity="soft"
          size="sm"
          disabled={!mayReconcile}
          onClick={() => reconcileRow(row.rowId)}
        >
          Look in QuickBooks
        </Button>
      }
    />
  );
}
