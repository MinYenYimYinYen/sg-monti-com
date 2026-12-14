"use client";

import { shallowEqual, useSelector } from "react-redux";
import { LifeBuoy } from "lucide-react";
import { AppState } from "@/store";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/style/components/select";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import {
  CARDHOLDER_FLAG_REASONS,
  CardholderFlagReason,
} from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { cardholderFlagChoiceLabels } from "@/app/qbo/importCCTxn/_lib/importEntryFlagLabels";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

// A Radix item cannot hold an empty value, so "no help needed" has a value of its own.
const NO_HELP = "none";

/**
 * "Need help?" for one of the cardholder's transactions. It is how a cardholder says what they
 * cannot answer (the vendor, the category), that the purchase is inventory, or something else.
 * The accountant sees it on their page and clears it by resolving the row. A row with a help
 * choice is not counted as waiting on the cardholder. Nothing is saved until Save, and "other"
 * cannot be saved without a note.
 */
export function EntryHelpPicker({ rowId }: { rowId: string }) {
  const view = useSelector(
    (state: AppState) => ccTxnEntrySelect.entryView(state, rowId),
    shallowEqual,
  );
  const mayWrite = useSelector(userCapabilitiesSelect.allows)(can.ccTransactionEntries.write);
  const { setFlagReason } = useCcTxnEntry({ autoLoad: false });

  if (!view) return null;

  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      <LifeBuoy className="h-4 w-4 shrink-0" />
      <span className="shrink-0">Need help?</span>
      <Select
        variant="shadcnDefault"
        className="w-64"
        value={view.flagReason === "" ? NO_HELP : view.flagReason}
        disabled={!mayWrite}
        onValueChange={(value) =>
          setFlagReason({
            rowId,
            merchantKey: view.merchantKey,
            flagReason: value === NO_HELP ? null : (value as CardholderFlagReason),
          })
        }
      >
        <SelectTrigger aria-label="Need help with this transaction?">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_HELP}>No help needed</SelectItem>
          {CARDHOLDER_FLAG_REASONS.map((reason) => (
            <SelectItem key={reason} value={reason}>
              {cardholderFlagChoiceLabels[reason]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
