"use client";

import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { can } from "@/permission/can";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

function LoadCcTxnEntry() {
  // Quiet: this runs for the cardholder on every page, so it must not flash the loading overlay.
  useCcTxnEntry({ autoLoad: true, isQuiet: true });
  return null;
}

// Mounted outside the popover content, which unmounts when closed, so the count on the inbox button
// stays current. A hook cannot be called conditionally, so the component that calls it sits inside
// the gate. The count is built from the person's own rows and the saved merchant mappings, so the
// load only fires for a user who holds both reads (the same two the cardholder page needs).
export function CcTxnEntryLoader() {
  return (
    <GatedPanel requirement={can.ccTransactionEntries.read} renderNull>
      <GatedPanel requirement={can.ccMerchantMappings.read} renderNull>
        <LoadCcTxnEntry />
      </GatedPanel>
    </GatedPanel>
  );
}
