"use client";

import { useQboAccount } from "@/app/qbo/account/useQboAccount";
import { useQboVendor } from "@/app/qbo/vendor/useQboVendor";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

/**
 * Single orchestration point for the data the cardholder page needs. Called once in layout.tsx.
 * No customers or employees: a cardholder never creates a vendor, so there is no name to check.
 * Needs the read-only `qboVendors.read` and `qboAccounts.read` (answer A20).
 */
export function useCcTxnEntryDeps() {
  useQboAccount({ autoLoad: true });
  useQboVendor({ autoLoad: true });
  useCcTxnEntry({ autoLoad: true });
}
