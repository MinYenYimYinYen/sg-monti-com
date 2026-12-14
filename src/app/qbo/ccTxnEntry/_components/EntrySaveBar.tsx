"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { useCcTxnEntry, useResetCcTxnEntryStatus } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

/**
 * The one place the cardholder page saves. A partial save is fine: a row left unfinished simply
 * stays on the list. Rows the server refused stay in the drafts and are listed here.
 */
export function EntrySaveBar() {
  const rowChanges = useSelector(ccTxnEntrySelect.rowChanges);
  const hasDrafts = useSelector(ccTxnEntrySelect.hasDrafts);
  const isSavable = useSelector(ccTxnEntrySelect.canSave);
  const missingNoteCount = useSelector(ccTxnEntrySelect.rowIdsMissingNote).length;
  const unmappedCount = useSelector(ccTxnEntrySelect.myUnmappedCount);
  const totalCount = useSelector(ccTxnEntrySelect.myOpenRows).length;
  const saveStatus = useSelector(ccTxnEntrySelect.saveStatus);
  const saveFailures = useSelector(ccTxnEntrySelect.saveFailures);
  const mayWrite = useSelector(userCapabilitiesSelect.allows)(can.ccTransactionEntries.write);
  const { saveEntries, discardDrafts } = useCcTxnEntry({ autoLoad: false });
  useResetCcTxnEntryStatus();

  return (
    <div className="sticky top-0 z-10 space-y-2 border-b border-border bg-background px-6 py-3">
      <div className="flex flex-wrap items-center gap-3">
        <p className="flex-1 text-sm text-muted-foreground">
          {unmappedCount === 0
            ? `${totalCount} transaction${totalCount === 1 ? "" : "s"}, none waiting on you.`
            : `${unmappedCount} of ${totalCount} transaction${totalCount === 1 ? "" : "s"} still need a vendor or an account.`}
          {hasDrafts &&
            ` Unsaved changes on ${rowChanges.length} transaction${rowChanges.length === 1 ? "" : "s"}.`}
          {missingNoteCount > 0 &&
            ` ${missingNoteCount} transaction${missingNoteCount === 1 ? " needs" : "s need"} a note before you can save.`}
          {saveStatus === "success" && " Saved."}
        </p>
        <Button variant="primary" intensity="soft" disabled={!hasDrafts} onClick={discardDrafts}>
          Discard changes
        </Button>
        <Button
          variant="primary"
          disabled={!isSavable || !mayWrite}
          onClick={() => saveEntries(rowChanges)}
        >
          Save
        </Button>
      </div>
      {saveFailures.length > 0 && (
        <ul className="space-y-0.5 text-xs text-destructive">
          {saveFailures.map((failure) => (
            <li key={`${failure.rowId}:${failure.message}`}>
              {failure.rowId === "" ? "" : `${failure.rowId}: `}
              {failure.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
