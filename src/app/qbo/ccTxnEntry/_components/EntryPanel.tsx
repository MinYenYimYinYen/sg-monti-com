"use client";

import { useSelector } from "react-redux";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { EntryRowLine } from "@/app/qbo/ccTxnEntry/_components/EntryRowLine";
import { EntrySaveBar } from "@/app/qbo/ccTxnEntry/_components/EntrySaveBar";

/**
 * The cardholder's own transactions that are still waiting, with the rows of one merchant side by
 * side. The panel itself is the scroll context, and the save bar sticks to its top.
 */
export function EntryPanel() {
  const displayRowIds = useSelector(ccTxnEntrySelect.displayRowIds);

  return (
    <div className="h-full overflow-y-auto">
      {displayRowIds.length === 0 ? (
        <div className="p-6">
          <p className="text-sm text-muted-foreground">
            You have no transactions waiting. New ones appear here after the next card import.
          </p>
        </div>
      ) : (
        <>
          <EntrySaveBar />
          <div className="space-y-2 p-6">
            <p className="text-sm text-muted-foreground">
              Choose the vendor and the expense account for each of your card transactions, and add
              a note if it helps. Choosing a vendor or account on one transaction fills in the same
              merchant&apos;s other transactions (shaded). Nothing is saved until you press Save,
              and you can save before you have finished. Nothing is sent to QuickBooks from here:
              the accountant reviews and posts.
            </p>
            {displayRowIds.map((rowId) => (
              <EntryRowLine key={rowId} rowId={rowId} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
