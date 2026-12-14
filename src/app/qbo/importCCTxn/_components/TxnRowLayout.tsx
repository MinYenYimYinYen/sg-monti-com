"use client";

import { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/style/utils";
import { formatCents } from "@/app/qbo/importCCTxn/_lib/importFileUtils";
import { CardholderLabel } from "@/app/qbo/importCCTxn/_components/CardholderLabel";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";

// check, transaction, amount, vendor, account, action. The three flexible columns share the extra
// width, so the pickers grow with the screen instead of wrapping. The notes line under each row is
// indented (pl-8) to match the check column, which is 1.25rem plus the 0.75rem gap.
const ROW_COLUMNS =
  "xl:grid-cols-[1.25rem_minmax(14rem,1.3fr)_5.5rem_minmax(12rem,1fr)_minmax(12rem,1fr)_5.5rem]";

export type TxnRowLayoutProps = {
  row: Pick<
    ImportRow,
    "formatId" | "last4" | "description" | "transactionDate" | "amountCents"
  >;
  /** Ready to post (accountant) or fully entered (cardholder): shows the green check. */
  isReady: boolean;
  /** The vendor was filled in for this row and nobody has confirmed it: the secondary look. */
  needsConfirmation?: boolean;
  /** Dimmed. The slots are expected to disable their own inputs. */
  isIgnored?: boolean;
  /** The cardholder's own page has no use for their own name. */
  showCardholder?: boolean;
  vendorSlot: ReactNode;
  accountSlot: ReactNode;
  actionSlot: ReactNode;
  /** The line under the row: checkboxes, warnings, the cardholder's note. */
  notesSlot?: ReactNode;
};

/**
 * The look of one transaction, shared by the accountant's review page and the cardholder's entry
 * page. It holds layout only: what goes in the vendor, account, action and notes cells, and where
 * the data comes from, is up to each page, so neither page's state leaks into the other.
 */
export function TxnRowLayout({
  row,
  isReady,
  needsConfirmation = false,
  isIgnored = false,
  showCardholder = true,
  vendorSlot,
  accountSlot,
  actionSlot,
  notesSlot,
}: TxnRowLayoutProps) {
  return (
    <div
      className={cn(
        "space-y-2 rounded-md border p-3",
        needsConfirmation ? "border-secondary/40 bg-secondary/10" : "border-border bg-card",
        isIgnored && "opacity-70",
      )}
    >
      {/* Wide screens use fixed columns so every row lines up; narrow ones wrap as a flow. */}
      <div className={`flex flex-wrap items-center gap-3 xl:grid xl:flex-nowrap ${ROW_COLUMNS}`}>
        <div
          className="flex h-5 w-5 shrink-0 items-center justify-center"
          aria-label={isReady ? "Ready" : "Not ready"}
        >
          {isReady && <Check className="h-5 w-5 text-accent" />}
        </div>

        <div className="min-w-56 flex-1 xl:min-w-0">
          {showCardholder && <CardholderLabel formatId={row.formatId} last4={row.last4} />}
          <div className="truncate font-mono text-sm font-semibold text-foreground">
            {row.description}
          </div>
          <div className="text-xs text-muted-foreground">
            {row.transactionDate}, card {row.last4}
          </div>
        </div>
        <div className="text-right text-sm font-medium text-foreground">
          {formatCents(row.amountCents)}
        </div>

        {vendorSlot}
        {accountSlot}
        {actionSlot}
      </div>

      {notesSlot && <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-8">{notesSlot}</div>}
    </div>
  );
}
