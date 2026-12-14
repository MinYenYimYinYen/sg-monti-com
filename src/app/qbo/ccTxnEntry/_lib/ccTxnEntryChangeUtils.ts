import {
  CARDHOLDER_FLAG_REASONS,
  FLAG_REASON_NEEDING_NOTE,
  ImportRow,
} from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { buildMerchantKey } from "@/app/qbo/importCCTxn/_lib/importMerchantKey";
import { cardAssignmentKey } from "@/app/qbo/importCCTxn/_lib/importMappingUtils";
import {
  CARDHOLDER_NOTE_MAX_LENGTH,
  EntryFailure,
  RowEntryChange,
} from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";

// Pure checks on what a cardholder sends: whose rows they are, and whether each change is
// well formed. What the changes then do to mappings and rows is in ccTxnEntryPlanUtils.

/** The merchant by today's rules, not the stored key, which could be out of date. */
export function merchantKeyOf(row: Pick<ImportRow, "description">): string {
  return buildMerchantKey(row.description);
}

/** Whether the row is on a card assigned to the caller. `ownedCardKeys` are formatId:last4 strings. */
export function isRowOwned({
  row,
  ownedCardKeys,
}: {
  row: Pick<ImportRow, "formatId" | "last4">;
  ownedCardKeys: Set<string>;
}): boolean {
  return ownedCardKeys.has(cardAssignmentKey({ formatId: row.formatId, last4: row.last4 }));
}

/**
 * Whether a help choice of `other` is missing the note it needs: the note this change would leave
 * on the row (its own, else the one already saved) is empty.
 */
export function isFlagMissingNote({
  flagReason,
  note,
  savedNote,
}: {
  flagReason: string | null | undefined;
  note: string | undefined;
  savedNote: string | undefined;
}): boolean {
  if (flagReason !== FLAG_REASON_NEEDING_NOTE) return false;
  return (note ?? savedNote ?? "").trim() === "";
}

/** Changes that fail the shape check, with why. Everything else is checked against stored data later. */
export function validateRowChanges(rowChanges: RowEntryChange[]): EntryFailure[] {
  const failures: EntryFailure[] = [];
  for (const change of rowChanges) {
    const rowId = typeof change.rowId === "string" ? change.rowId.trim() : "";
    if (rowId === "") {
      failures.push({ rowId: "", message: "A change did not say which row it is for." });
    } else if (
      change.vendorId === undefined &&
      change.accountId === undefined &&
      change.note === undefined &&
      change.flagReason === undefined
    ) {
      failures.push({ rowId, message: "There is nothing to save for this row." });
    } else if (change.vendorId !== undefined && change.vendorId.trim() === "") {
      failures.push({ rowId, message: "Choose a vendor." });
    } else if (change.accountId !== undefined && change.accountId.trim() === "") {
      failures.push({ rowId, message: "Choose an account." });
    } else if (
      change.flagReason !== undefined &&
      change.flagReason !== null &&
      !(CARDHOLDER_FLAG_REASONS as readonly string[]).includes(change.flagReason)
    ) {
      // `unexpectedVendor` is set by the server and is never a choice, whatever the request says.
      failures.push({ rowId, message: "That is not a reason you can choose." });
    } else if (change.note !== undefined && change.note.length > CARDHOLDER_NOTE_MAX_LENGTH) {
      failures.push({
        rowId,
        message: `A note can be at most ${CARDHOLDER_NOTE_MAX_LENGTH} characters.`,
      });
    }
  }
  return failures;
}

/** One change per row. A row sent twice keeps its last change. */
export function dedupeRowChanges(rowChanges: RowEntryChange[]): RowEntryChange[] {
  return [...new Map(rowChanges.map((change) => [change.rowId, change])).values()];
}

/** The row ids of the failures, so the rest of a save can skip them. */
export function failedRowIdSet(failures: EntryFailure[]): Set<string> {
  return new Set(failures.map((failure) => failure.rowId));
}
