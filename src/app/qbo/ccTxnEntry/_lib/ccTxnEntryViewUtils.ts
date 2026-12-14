import { MerchantMapping } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import {
  CARDHOLDER_FLAG_REASONS,
  CardholderFlagReason,
} from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { RowEntryDraft, RowEntryView } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";
import { isFlagMissingNote } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryChangeUtils";

// Pure logic behind the cardholder page: what each row shows, given the saved mappings and the
// unsaved drafts, and which rows still need the person. Nothing here reads a store.

/** The row's own pick, else another row of the merchant picked this session (inferred), else saved. */
function resolveVendor({
  row,
  draft,
  familyDraft,
  mapping,
}: {
  row: ImportRow;
  draft: RowEntryDraft | undefined;
  familyDraft: RowEntryDraft | undefined;
  mapping: MerchantMapping | undefined;
}): Pick<RowEntryView, "vendorId" | "vendorSource"> {
  if (draft?.vendorId !== undefined) return { vendorId: draft.vendorId, vendorSource: "chosen" };
  // A saved pick that differs from the saved vendor is kept as a flag for the accountant. The
  // cardholder still sees their own pick, with no flag shown (A11).
  if (row.entryFlag?.reason === "unexpectedVendor" && row.entryFlag.proposedVendorId) {
    return { vendorId: row.entryFlag.proposedVendorId, vendorSource: "chosen" };
  }
  // A pick fills a merchant that has no saved vendor. Where one is saved, a different pick on
  // another row is that row's own, so it is not shown here.
  if (!mapping?.vendorId && familyDraft?.vendorId !== undefined) {
    return { vendorId: familyDraft.vendorId, vendorSource: "inferred" };
  }
  if (mapping?.vendorId) return { vendorId: mapping.vendorId, vendorSource: "stored" };
  return { vendorId: "", vendorSource: "none" };
}

function resolveAccount({
  row,
  draft,
  familyDraft,
  mapping,
}: {
  row: ImportRow;
  draft: RowEntryDraft | undefined;
  familyDraft: RowEntryDraft | undefined;
  mapping: MerchantMapping | undefined;
}): Pick<RowEntryView, "accountId" | "accountSource"> {
  if (draft?.accountId !== undefined) return { accountId: draft.accountId, accountSource: "chosen" };
  if (row.accountId) return { accountId: row.accountId, accountSource: "stored" };
  if (!mapping?.defaultAccountId && familyDraft?.accountId !== undefined) {
    return { accountId: familyDraft.accountId, accountSource: "inferred" };
  }
  if (mapping?.defaultAccountId) {
    return { accountId: mapping.defaultAccountId, accountSource: "stored" };
  }
  return { accountId: "", accountSource: "none" };
}

/** The first drafted row of the same merchant other than this one that picked the field. */
function findFamilyDraft({
  drafts,
  row,
  field,
}: {
  drafts: RowEntryDraft[];
  row: ImportRow;
  field: "vendorId" | "accountId";
}): RowEntryDraft | undefined {
  return drafts.find(
    (draft) =>
      draft.rowId !== row.rowId && draft.merchantKey === row.merchantKey && draft[field] !== undefined,
  );
}

/**
 * The help choice the person sees: what they picked this session (null is "no help needed"), else
 * the flag saved on the row. The automatic `unexpectedVendor` flag is not theirs, so it shows as
 * no choice (answer A11: the flag is for the accountant only).
 */
function resolveFlagReason({
  row,
  draft,
}: {
  row: ImportRow;
  draft: RowEntryDraft | undefined;
}): CardholderFlagReason | "" {
  if (draft?.flagReason !== undefined) return draft.flagReason ?? "";
  const saved = row.entryFlag?.reason;
  return saved && (CARDHOLDER_FLAG_REASONS as readonly string[]).includes(saved)
    ? (saved as CardholderFlagReason)
    : "";
}

export function buildEntryViews({
  rows,
  drafts,
  mappingMap,
}: {
  rows: ImportRow[];
  drafts: RowEntryDraft[];
  mappingMap: Map<string, MerchantMapping>;
}): Map<string, RowEntryView> {
  const draftMap = new Map(drafts.map((draft) => [draft.rowId, draft]));
  const views = new Map<string, RowEntryView>();

  for (const row of rows) {
    const draft = draftMap.get(row.rowId);
    const mapping = mappingMap.get(row.merchantKey);
    const vendor = resolveVendor({
      row,
      draft,
      familyDraft: findFamilyDraft({ drafts, row, field: "vendorId" }),
      mapping,
    });
    const account = resolveAccount({
      row,
      draft,
      familyDraft: findFamilyDraft({ drafts, row, field: "accountId" }),
      mapping,
    });
    const flagReason = resolveFlagReason({ row, draft });
    views.set(row.rowId, {
      rowId: row.rowId,
      merchantKey: row.merchantKey,
      ...vendor,
      ...account,
      flagReason,
      note: draft?.note ?? row.cardholderNote ?? "",
      hasEntry: Boolean(row.accountId || row.cardholderNote || row.entryFlag),
      isComplete: vendor.vendorId !== "" && account.accountId !== "",
      isMissingRequiredNote: isFlagMissingNote({
        flagReason: flagReason === "" ? null : flagReason,
        note: draft?.note,
        savedNote: row.cardholderNote,
      }),
      hasUnsavedChange: draft !== undefined,
    });
  }
  return views;
}

/**
 * Whether a row still needs the cardholder: saved data gives it no vendor or no account. A row
 * the cardholder asked for help with is not nagged about. Drafts do not count, so the number
 * only goes down once an entry is saved.
 */
export function isRowUnmapped({
  row,
  mapping,
}: {
  row: ImportRow;
  mapping: MerchantMapping | undefined;
}): boolean {
  if (row.entryFlag) return false;
  const hasVendor = Boolean(mapping?.vendorId);
  const hasAccount = Boolean(row.accountId || mapping?.defaultAccountId);
  return !hasVendor || !hasAccount;
}

/** Rows that need the cardholder, in the order given. */
export function pickUnmappedRows({
  rows,
  mappingMap,
}: {
  rows: ImportRow[];
  mappingMap: Map<string, MerchantMapping>;
}): ImportRow[] {
  return rows.filter((row) => isRowUnmapped({ row, mapping: mappingMap.get(row.merchantKey) }));
}

/** Row ids in display order: a merchant's rows together, then by date, so siblings sit side by side. */
export function sortEntryRowIds(rows: ImportRow[]): string[] {
  return [...rows]
    .sort(
      (a, b) =>
        a.merchantKey.localeCompare(b.merchantKey) ||
        a.transactionDate.localeCompare(b.transactionDate) ||
        a.rowId.localeCompare(b.rowId),
    )
    .map((row) => row.rowId);
}
