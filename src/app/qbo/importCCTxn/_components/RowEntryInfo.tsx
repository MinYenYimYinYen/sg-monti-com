"use client";

import { useSelector } from "react-redux";
import { MessageSquare, LifeBuoy } from "lucide-react";
import { cn } from "@/style/utils";
import { qboVendorSelect } from "@/app/qbo/vendor/qboVendorSelect";
import { entryFlagReasonLabels } from "@/app/qbo/importCCTxn/_lib/importEntryFlagLabels";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";

/**
 * What a cardholder told the accountant about a row: the note they wrote, and the reason they
 * asked for help. Shown on the accountant's page only. Renders nothing for a row with neither.
 */
export function RowEntryInfo({
  row,
  isResolved = false,
}: {
  row: Pick<ImportRow, "cardholderNote" | "entryFlag">;
  /** The accountant resolved the flag this session and has not saved yet: it is shown struck through. */
  isResolved?: boolean;
}) {
  const vendorMap = useSelector(qboVendorSelect.vendorMap);
  const { cardholderNote, entryFlag } = row;
  if (!cardholderNote && !entryFlag) return null;

  const proposedVendorName = entryFlag?.proposedVendorId
    ? (vendorMap.get(entryFlag.proposedVendorId)?.DisplayName ?? null)
    : null;

  return (
    <>
      {entryFlag && (
        <span
          className={cn(
            "inline-flex items-center gap-1 text-xs text-secondary",
            isResolved && "line-through opacity-60",
          )}
        >
          <LifeBuoy className="h-4 w-4 shrink-0" />
          {entryFlagReasonLabels[entryFlag.reason]}
          {proposedVendorName && `: ${proposedVendorName}`}
        </span>
      )}
      {cardholderNote && (
        <span className="inline-flex items-center gap-1 text-xs text-foreground">
          <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" />
          {cardholderNote}
        </span>
      )}
    </>
  );
}
