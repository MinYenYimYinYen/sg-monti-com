"use client";

import { useSelector } from "react-redux";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/style/components/alert-dialog";
import { importPostSelect } from "@/app/qbo/importCCTxn/post/importPostSelect";
import { useImportPost } from "@/app/qbo/importCCTxn/post/useImportPost";
import { formatCents } from "@/app/qbo/importCCTxn/_lib/importFileUtils";
import { describeRunButton } from "@/app/qbo/importCCTxn/_lib/importReviewRunUtils";
import { RowsPreviewNotes } from "@/app/qbo/importCCTxn/_components/RowsPreviewNotes";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium text-foreground">{value}</dd>
    </div>
  );
}

/**
 * Shows exactly what the run would send to the live books, which ignored rows it would dismiss,
 * and what it would leave out and why. Opens when the server has returned a preview. The button
 * posts exactly the rows listed as ready and dismisses exactly the rows ignored when the run was
 * started, nothing else. Rows whose description nobody confirmed are counted but never block.
 */
export function RowsConfirmDialog() {
  const rowsPreview = useSelector(importPostSelect.rowsPreview);
  const dismissRowIds = useSelector(importPostSelect.runDismissRowIds);
  const mayPost = useSelector(userCapabilitiesSelect.allows)(can.qboExpensePostings.write);
  const { postRows, closeRowsPreview } = useImportPost();

  if (!rowsPreview) return null;
  const { readyRowIds, readyCount, readyTotalCents, batchCount } = rowsPreview;
  const dismissCount = dismissRowIds.length;
  const hasWork = readyCount > 0 || dismissCount > 0;

  return (
    <AlertDialog open onOpenChange={(open) => !open && closeRowsPreview()}>
      <AlertDialogContent className="max-h-[85vh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>
            {readyCount > 0
              ? "Post these expenses to QuickBooks?"
              : dismissCount > 0
                ? "Dismiss these rows?"
                : "Nothing to post"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {readyCount > 0
              ? "This creates real credit card expenses in the live books. Compare the total with your card statement."
              : dismissCount > 0
                ? "Nothing is sent to QuickBooks. These rows are marked as handled there and will not be shown again."
                : "Fix the problems below, then try again."}
          </AlertDialogDescription>
        </AlertDialogHeader>

        <dl className="divide-y divide-border rounded-md border border-border px-3">
          <Line label="Expenses to post" value={String(readyCount)} />
          {readyCount > 0 && <Line label="Total" value={formatCents(readyTotalCents)} />}
          {readyCount > 0 && (
            <Line
              label="Sent in"
              value={`${batchCount} batch${batchCount === 1 ? "" : "es"} of up to 30`}
            />
          )}
          <Line label="Rows to dismiss" value={String(dismissCount)} />
        </dl>

        <RowsPreviewNotes preview={rowsPreview} dismissCount={dismissCount} />

        <AlertDialogFooter>
          <AlertDialogCancel>{hasWork ? "Cancel" : "Close"}</AlertDialogCancel>
          {hasWork && (
            <AlertDialogAction
              disabled={!mayPost}
              onClick={() => postRows({ rowIds: readyRowIds, dismissRowIds })}
            >
              {describeRunButton({ postCount: readyCount, dismissCount })}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
