"use client";

import { shallowEqual, useSelector } from "react-redux";
import { AppState } from "@/store";
import { Button } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { TxnRowLayout } from "@/app/qbo/importCCTxn/_components/TxnRowLayout";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";
import { EntryVendorPicker } from "@/app/qbo/ccTxnEntry/_components/EntryVendorPicker";
import { EntryAccountPicker } from "@/app/qbo/ccTxnEntry/_components/EntryAccountPicker";
import { EntryHelpPicker } from "@/app/qbo/ccTxnEntry/_components/EntryHelpPicker";
import { CARDHOLDER_NOTE_MAX_LENGTH } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";

/**
 * One of the cardholder's transactions. Key it on rowId and pass only the id: the row reads its
 * own view from state, so a pick on a sibling updates it without the parent re-rendering. A
 * secondary background means a value was filled in from another transaction of the same merchant
 * and this one was not looked at. A green check means both a vendor and an account are chosen.
 * It shows the same layout as the accountant's row (TxnRowLayout) but none of the accountant's
 * controls: no ignore, no always-skip, no posting.
 */
export function EntryRowLine({ rowId }: { rowId: string }) {
  const row = useSelector((state: AppState) => ccTxnEntrySelect.entryRow(state, rowId));
  const view = useSelector(
    (state: AppState) => ccTxnEntrySelect.entryView(state, rowId),
    shallowEqual,
  );
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { setDraftValue, clearEntry } = useCcTxnEntry({ autoLoad: false });

  if (!row || !view) return null;

  const isFilledIn = view.vendorSource === "inferred" || view.accountSource === "inferred";

  return (
    <TxnRowLayout
      row={row}
      isReady={view.isComplete && view.flagReason === ""}
      needsConfirmation={isFilledIn}
      showCardholder={false}
      vendorSlot={<EntryVendorPicker rowId={rowId} />}
      accountSlot={<EntryAccountPicker rowId={rowId} />}
      actionSlot={
        <Button
          variant="destructive"
          intensity="soft"
          size="sm"
          disabled={!view.hasEntry || !allows(can.ccTransactionEntries.delete)}
          onClick={() => clearEntry(rowId)}
        >
          Clear
        </Button>
      }
      notesSlot={
        <>
          <EntryHelpPicker rowId={rowId} />
          <label className="flex w-full max-w-2xl items-center gap-2 text-xs text-muted-foreground">
            <span className="shrink-0">Note</span>
            <Input
              value={view.note}
              maxLength={CARDHOLDER_NOTE_MAX_LENGTH}
              placeholder={
                view.flagReason === "other"
                  ? "Required: tell us what you need help with"
                  : "What was this for? (optional)"
              }
              aria-invalid={view.isMissingRequiredNote}
              disabled={!allows(can.ccTransactionEntries.write)}
              onChange={(event) =>
                setDraftValue({
                  rowId,
                  merchantKey: view.merchantKey,
                  field: "note",
                  value: event.target.value,
                })
              }
            />
          </label>
          {view.isMissingRequiredNote && (
            <span className="text-xs text-destructive">
              Write a note to say what you need help with.
            </span>
          )}
        </>
      }
    />
  );
}
