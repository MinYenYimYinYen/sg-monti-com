"use client";

import { PageLayout } from "@/components/PageLayout/PageLayout";
import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { can } from "@/permission/can";
import { useCcTxnEntryDeps } from "@/app/qbo/ccTxnEntry/useCcTxnEntryDeps";

/**
 * The cardholder page has its own layout, outside importCCTxn's: that layout is gated by
 * `ccImportRows.read`, which a cardholder does not hold, and it loads customers and employees a
 * cardholder has no use for. The page is gated by the read of the cardholder's own entries. The
 * vendor and account reads it also needs are ones the user's bundle must hold (A20): without
 * them the pickers stay empty and the load shows a refusal toast.
 */
export default function CcTxnEntryLayout({ children }: { children: React.ReactNode }) {
  return (
    <GatedPanel requirement={can.ccTransactionEntries.read}>
      <CcTxnEntryShell>{children}</CcTxnEntryShell>
    </GatedPanel>
  );
}

// Separate from the gate so the deps hook is only ever called for a user who holds the read.
function CcTxnEntryShell({ children }: { children: React.ReactNode }) {
  useCcTxnEntryDeps();

  return (
    <PageLayout>
      <PageLayout.Header
        left={
          <span className="text-sm font-medium text-foreground">
            Categorize My Credit Card Transactions
          </span>
        }
      />
      <PageLayout.Body>{children}</PageLayout.Body>
    </PageLayout>
  );
}
