"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { describeWaitingCardTransactions } from "./ccTxnEntryWording";

// Only points the way. The transactions are categorized on their own page, where each one is on
// screen beside its vendor and account, so nothing here can change one.
export function CcTxnEntryNotice({ onCloseAction }: { onCloseAction: () => void }) {
  const unmappedCount = useSelector(ccTxnEntrySelect.myUnmappedCount);

  if (unmappedCount === 0) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        None of your credit card transactions are waiting.
      </p>
    );
  }

  return (
    <div className="space-y-2 rounded-md border border-border bg-card p-3 text-sm">
      <p className="font-medium text-foreground">{describeWaitingCardTransactions(unmappedCount)}</p>
      <p className="text-muted-foreground">
        Choose the vendor and the expense account for each one, and add a note if it helps. Nothing
        is sent to QuickBooks from there: the accountant reviews and posts.
      </p>
      <Link
        href="/qbo/ccTxnEntry"
        onClick={onCloseAction}
        className="inline-block text-primary underline underline-offset-2"
      >
        Categorize my transactions
      </Link>
    </div>
  );
}
