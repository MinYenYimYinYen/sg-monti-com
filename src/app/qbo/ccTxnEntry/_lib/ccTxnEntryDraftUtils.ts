import { CardholderFlagReason } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { RowEntryChange, RowEntryDraft } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";

// Pure transitions of the cardholder's unsaved entries. The reducers are thin wrappers around
// these. The draft holds only what the person did on a row this session.

export const emptyEntryDrafts: RowEntryDraft[] = [];

export type DraftField = "vendorId" | "accountId" | "note";

/** Sets one field of one row's draft. The row's draft is created on its first change. */
export function setDraftField({
  drafts,
  rowId,
  merchantKey,
  field,
  value,
}: {
  drafts: RowEntryDraft[];
  rowId: string;
  merchantKey: string;
  field: DraftField;
  value: string;
}): RowEntryDraft[] {
  const existing = drafts.find((draft) => draft.rowId === rowId);
  const next: RowEntryDraft = { ...(existing ?? { rowId, merchantKey }), [field]: value };
  return existing
    ? drafts.map((draft) => (draft.rowId === rowId ? next : draft))
    : [...drafts, next];
}

/** Drops one field of one row's draft (the person put it back to what is saved). */
export function clearDraftField({
  drafts,
  rowId,
  field,
}: {
  drafts: RowEntryDraft[];
  rowId: string;
  field: DraftField;
}): RowEntryDraft[] {
  return drafts
    .map((draft) => {
      if (draft.rowId !== rowId) return draft;
      const rest = { ...draft };
      delete rest[field];
      return rest;
    })
    .filter(hasAnyDraftValue);
}

function hasAnyDraftValue(draft: RowEntryDraft): boolean {
  return (
    draft.vendorId !== undefined ||
    draft.accountId !== undefined ||
    draft.note !== undefined ||
    draft.flagReason !== undefined
  );
}

/**
 * Sets the help choice on one row: a reason, or `null` for "no help needed". Kept apart from
 * setDraftField because it is not a string.
 */
export function setDraftFlag({
  drafts,
  rowId,
  merchantKey,
  flagReason,
}: {
  drafts: RowEntryDraft[];
  rowId: string;
  merchantKey: string;
  flagReason: CardholderFlagReason | null;
}): RowEntryDraft[] {
  const existing = drafts.find((draft) => draft.rowId === rowId);
  const next: RowEntryDraft = { ...(existing ?? { rowId, merchantKey }), flagReason };
  return existing
    ? drafts.map((draft) => (draft.rowId === rowId ? next : draft))
    : [...drafts, next];
}

/** Whether there is anything unsaved. Drafts are dropped when emptied, so any draft is a change. */
export function hasEntryDrafts(drafts: RowEntryDraft[]): boolean {
  return drafts.some(hasAnyDraftValue);
}

/** What one Save sends: each drafted row's picks and note. The merchant key stays in the browser. */
export function buildRowChanges(drafts: RowEntryDraft[]): RowEntryChange[] {
  return drafts.map((draft) => ({
    rowId: draft.rowId,
    ...(draft.vendorId === undefined ? {} : { vendorId: draft.vendorId }),
    ...(draft.accountId === undefined ? {} : { accountId: draft.accountId }),
    ...(draft.note === undefined ? {} : { note: draft.note }),
    ...(draft.flagReason === undefined ? {} : { flagReason: draft.flagReason }),
  }));
}

/** What is left of the drafts after a save: only the rows the server refused, so they can be fixed. */
export function keepRefusedDrafts({
  drafts,
  refusedRowIds,
}: {
  drafts: RowEntryDraft[];
  refusedRowIds: string[];
}): RowEntryDraft[] {
  const refused = new Set(refusedRowIds);
  return drafts.filter((draft) => refused.has(draft.rowId));
}

/** A row that left the list (posted, dismissed) has nothing left to draft. */
export function dropDraftsForMissingRows({
  drafts,
  rowIds,
}: {
  drafts: RowEntryDraft[];
  rowIds: Set<string>;
}): RowEntryDraft[] {
  return drafts.filter((draft) => rowIds.has(draft.rowId));
}
