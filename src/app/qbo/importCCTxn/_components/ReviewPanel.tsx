"use client";

import { useSelector } from "react-redux";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { MapSaveBar } from "@/app/qbo/importCCTxn/_components/MapSaveBar";
import { PostRunResults } from "@/app/qbo/importCCTxn/_components/PostRunResults";
import { ReviewRowLine } from "@/app/qbo/importCCTxn/_components/ReviewRowLine";
import { ReviewRunButton } from "@/app/qbo/importCCTxn/_components/ReviewRunButton";
import { RowsConfirmDialog } from "@/app/qbo/importCCTxn/_components/RowsConfirmDialog";

/**
 * The accountant's one page: every row that still needs a decision, a retry or a look in
 * QuickBooks. Map what is unmapped, edit what is mapped, ignore what is handled in QuickBooks, save
 * as far as you have got, then post the rows that are ready. The panel itself is the scroll
 * context, and the bar sticks to its top.
 */
export function ReviewPanel() {
  const reviewRowIds = useSelector(importDecisionSelect.reviewDisplayRowIds);
  const { needsInputRowIds, otherRowIds } = useSelector(importDecisionSelect.reviewGroups);

  return (
    <div className="h-full overflow-y-auto">
      <div className="space-y-4 px-6 pt-6 empty:hidden">
        <PostRunResults />
      </div>
      {reviewRowIds.length === 0 ? (
        <div className="p-6">
          <p className="text-sm text-muted-foreground">
            Nothing to review. Import a file first; transactions that still need a decision appear
            here.
          </p>
        </div>
      ) : (
        <>
          <MapSaveBar runSlot={<ReviewRunButton />} />
          <div className="space-y-2 p-6">
            <p className="text-sm text-muted-foreground">
              Choosing a vendor or account on one transaction fills in the same merchant&apos;s
              other transactions. Those are shaded and offer a tick to confirm. Nothing is saved
              until you press Save, and you can save before every row is finished. Ignore a row to
              leave it for QuickBooks. Posting creates real expenses in the live books; you see
              exactly what will be sent first, and ignored rows are only dismissed once you
              confirm.
            </p>
            {needsInputRowIds.length > 0 && (
              <div className="space-y-2 rounded-md border border-secondary/40 bg-secondary/5 p-3">
                <div className="text-sm font-semibold text-foreground">
                  Needs your input ({needsInputRowIds.length})
                </div>
                <p className="text-xs text-muted-foreground">
                  A cardholder could not answer these. Choose a vendor and an expense account, then
                  press Resolve and Save. If the vendor is not in the list, add it with the plus
                  button. Inventory purchases can be ignored.
                </p>
                {needsInputRowIds.map((rowId) => (
                  <ReviewRowLine key={rowId} rowId={rowId} />
                ))}
              </div>
            )}
            {otherRowIds.map((rowId) => (
              <ReviewRowLine key={rowId} rowId={rowId} />
            ))}
          </div>
        </>
      )}
      <RowsConfirmDialog />
    </div>
  );
}
