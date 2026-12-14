import { MerchantMapping } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { EntryFlag, ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { RowEntryChange } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";
import { merchantKeyOf } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryChangeUtils";

// What a cardholder's changes do. The server applies it in two steps, because the second depends
// on the first:
//   1. planMappingFills: which missing vendor or default account may be filled on a shared mapping.
//   2. planRowWrites: what each row stores, judged against the mappings as they are afterwards.
// A cardholder never replaces an existing vendor (answer A7): a different pick becomes an
// `unexpectedVendor` flag on the row, for the accountant.

/** A part of a shared mapping a cardholder may fill, because the mapping has none yet. */
export type MappingFill = {
  merchantKey: string;
  vendorId?: string;
  defaultAccountId?: string;
};

export type RowField = "accountId" | "entryFlag" | "cardholderNote";

/** What to store on one row. `set` and `unset` never name the same field. */
export type RowWrite = {
  rowId: string;
  set: { accountId?: string; entryFlag?: EntryFlag; cardholderNote?: string };
  unset: RowField[];
};

/**
 * The parts of shared mappings the changes may fill. The first vendor picked for a merchant fills
 * a mapping that has no vendor, and the first account picked fills one that has no default
 * account. A part the mapping already has is never planned: it is not replaced.
 */
export function planMappingFills({
  rows,
  rowChanges,
  mappingMap,
}: {
  rows: Pick<ImportRow, "rowId" | "description">[];
  rowChanges: RowEntryChange[];
  mappingMap: Map<string, MerchantMapping>;
}): MappingFill[] {
  const rowMap = new Map(rows.map((row) => [row.rowId, row]));
  const fills = new Map<string, MappingFill>();

  for (const change of rowChanges) {
    const row = rowMap.get(change.rowId);
    if (!row) continue;
    const merchantKey = merchantKeyOf(row);
    const mapping = mappingMap.get(merchantKey);
    const fill = fills.get(merchantKey) ?? { merchantKey };

    if (change.vendorId !== undefined && !mapping?.vendorId && fill.vendorId === undefined) {
      fill.vendorId = change.vendorId;
    }
    if (
      change.accountId !== undefined &&
      !mapping?.defaultAccountId &&
      fill.defaultAccountId === undefined
    ) {
      fill.defaultAccountId = change.accountId;
    }
    if (fill.vendorId !== undefined || fill.defaultAccountId !== undefined) {
      fills.set(merchantKey, fill);
    }
  }
  return [...fills.values()];
}

function sameFlag(a: EntryFlag | undefined, b: EntryFlag): boolean {
  return a !== undefined && a.reason === b.reason && a.proposedVendorId === b.proposedVendorId;
}

/**
 * What happens to the row's flag. Two things can set it, and the person's explicit choice wins:
 * - A help choice (`flagReason`): a reason sets the flag. `null` withdraws it, but only a flag the
 *   person chose. The automatic `unexpectedVendor` flag is for the accountant and is not theirs
 *   to withdraw.
 * - A vendor that differs from the saved one sets `unexpectedVendor` (answer A7). A vendor that
 *   matches clears an old `unexpectedVendor` flag and leaves any other flag alone.
 * `set` and `unset` are never both given.
 */
function planFlagWrite({
  row,
  change,
  mapping,
}: {
  row: ImportRow;
  change: RowEntryChange;
  mapping: MerchantMapping | undefined;
}): { set?: EntryFlag; unset?: true } {
  if (change.flagReason !== undefined && change.flagReason !== null) {
    const flag: EntryFlag = { reason: change.flagReason };
    return sameFlag(row.entryFlag, flag) ? {} : { set: flag };
  }
  if (change.flagReason === null) {
    return row.entryFlag && row.entryFlag.reason !== "unexpectedVendor" ? { unset: true } : {};
  }

  if (change.vendorId === undefined) return {};
  if (mapping?.vendorId && mapping.vendorId !== change.vendorId) {
    const flag: EntryFlag = { reason: "unexpectedVendor", proposedVendorId: change.vendorId };
    return sameFlag(row.entryFlag, flag) ? {} : { set: flag };
  }
  return row.entryFlag?.reason === "unexpectedVendor" ? { unset: true } : {};
}

/**
 * What each row stores, judged against the mappings after the fills.
 * - Account: the mapping's default needs no row account (an earlier one is cleared). Any other
 *   pick is stored on the row.
 * - Flag: see planFlagWrite (a chosen reason, a withdrawal, or an `unexpectedVendor` from a pick).
 * - Note: trimmed. Empty clears it.
 * A row with nothing to change gets no write.
 */
export function planRowWrites({
  rows,
  rowChanges,
  finalMappingMap,
}: {
  rows: ImportRow[];
  rowChanges: RowEntryChange[];
  finalMappingMap: Map<string, MerchantMapping>;
}): RowWrite[] {
  const rowMap = new Map(rows.map((row) => [row.rowId, row]));
  const writes: RowWrite[] = [];

  for (const change of rowChanges) {
    const row = rowMap.get(change.rowId);
    if (!row) continue;
    const mapping = finalMappingMap.get(merchantKeyOf(row));
    const write: RowWrite = { rowId: row.rowId, set: {}, unset: [] };

    if (change.accountId !== undefined) {
      if (mapping?.defaultAccountId === change.accountId) {
        if (row.accountId) write.unset.push("accountId");
      } else if (row.accountId !== change.accountId) {
        write.set.accountId = change.accountId;
      }
    }

    const flagWrite = planFlagWrite({ row, change, mapping });
    if (flagWrite.set) write.set.entryFlag = flagWrite.set;
    if (flagWrite.unset) write.unset.push("entryFlag");

    if (change.note !== undefined) {
      const note = change.note.trim();
      if (note === "") {
        if (row.cardholderNote) write.unset.push("cardholderNote");
      } else if (note !== row.cardholderNote) {
        write.set.cardholderNote = note;
      }
    }

    if (Object.keys(write.set).length > 0 || write.unset.length > 0) writes.push(write);
  }
  return writes;
}
