import { CardholderFlagReason, ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";

// The cardholder's side of the credit card import: what a person changes on their own rows, and
// what the page shows for each. The stored shapes (ImportRow, MerchantMapping) stay in importCCTxn.

export const CARDHOLDER_NOTE_MAX_LENGTH = 500;

/**
 * What one of the caller's own rows asks to change. A part left out is left alone. An empty
 * `note` clears the note. `flagReason` is the "I need help" choice: a reason sets the flag, `null`
 * withdraws it, and `other` needs a note (saved with it or already on the row). The merchant is
 * never sent: the server derives it from the description.
 */
export type RowEntryChange = {
  rowId: string;
  vendorId?: string;
  accountId?: string;
  note?: string;
  flagReason?: CardholderFlagReason | null;
};

/** A row the server did not change, with why. The rest of the save still went through. */
export type EntryFailure = {
  rowId: string;
  message: string;
};

/** `rows` are every row the save accepted, as stored now, so the browser replaces its copies. */
export type SaveMyEntriesResult = {
  rows: ImportRow[];
  failures: EntryFailure[];
};

/**
 * What the person did on one row this session, not saved yet. `merchantKey` is only there so a
 * pick on one row can show on the other rows of the same merchant straight away.
 */
export type RowEntryDraft = {
  rowId: string;
  merchantKey: string;
  vendorId?: string;
  accountId?: string;
  note?: string;
  /** `null` is "no help needed": the person withdrew a flag. Left out means untouched. */
  flagReason?: CardholderFlagReason | null;
};

/** `inferred` means another row of the same merchant was picked this session, so this one was not looked at. */
export type EntrySource = "chosen" | "inferred" | "stored" | "none";

/** Primitives only, so a row can subscribe with shallowEqual and re-render only when it changes. */
export type RowEntryView = {
  rowId: string;
  merchantKey: string;
  vendorId: string;
  vendorSource: EntrySource;
  accountId: string;
  accountSource: EntrySource;
  note: string;
  /** The help choice as the person sees it: their saved one, or what they picked this session. "" is none. */
  flagReason: CardholderFlagReason | "";
  /** The row already carries something the person entered (an account, a note or a flag). */
  hasEntry: boolean;
  /** Both a vendor and an account are filled in. */
  isComplete: boolean;
  /** Asked for help with a reason that needs a note, and the note is empty. Blocks Save. */
  isMissingRequiredNote: boolean;
  hasUnsavedChange: boolean;
};
