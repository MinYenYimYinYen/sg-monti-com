import { ImportFormatId } from "@/app/qbo/importCCTxn/types/ImportCCTxnTypes";

// Our own stored data, kept as one plain type per shape (no Doc/Props layering in src/app/qbo).
// QBO references are held as Intuit `Id` strings; the vendor and account are resolved in selectors.

export const IMPORT_SKIP_REASONS = ["inventoryPurchase"] as const;
export type ImportSkipReason = (typeof IMPORT_SKIP_REASONS)[number];

/** The only user fields the browser gets, for choosing who is responsible for a card. */
export type AssignableUser = {
  userName: string;
  firstName: string;
  lastName: string;
};

/** Natural key: formatId. Which QBO credit card accounts a bank format can post to. */
export type FormatAccount = {
  formatId: ImportFormatId;
  /** QBO account Ids. A format usually has one, but may have several. */
  accountIds: string[];
  /** Must be one of accountIds. */
  defaultAccountId: string;
};

/** Natural key: formatId + last4. Every last4 in a file must have one before import. */
export type CardAssignment = {
  formatId: ImportFormatId;
  last4: string;
  /** The site user responsible for this card. */
  userName: string;
  cardholderName?: string;
  /** Overrides the format's default account for this card; must be one of its accountIds. */
  accountId?: string;
};

/**
 * Natural key: merchantKey + ownerUserName. A null owner applies to everyone; per-user rules are
 * not built yet but the field is here so they can be added without a migration.
 */
export type MerchantMapping = {
  merchantKey: string;
  ownerUserName: string | null;
  /**
   * Both are optional because a cardholder may know only one of them. A half-mapping still
   * counts as a suggestion for everyone (it prefills the part it has). "Mapped" means both are
   * present, and posting needs both.
   */
  vendorId?: string;
  defaultAccountId?: string;
  /** Other expense accounts this merchant has been posted to; offered first in the dropdown. */
  otherAccountIds: string[];
  /**
   * Full descriptions (uppercased, whitespace collapsed) a person has seen next to this vendor.
   * A row whose description is not listed still gets this mapping pre-filled, but is marked so a
   * person can confirm it. Never blocks posting. Reset when the vendor changes.
   */
  confirmedMerchants: string[];
};

/**
 * One half of a merchant mapping that the picker X can remove: the vendor, or an expense account
 * (the default account, or one of the other accounts).
 */
export type MappingPart = "vendor" | "account";

/**
 * What removing one suggestion did. `saved` are the mappings that lost that part and still hold
 * something else. `deleted` are mappings left with nothing at all, which were removed.
 */
export type ClearMappingPartResult = {
  saved: MerchantMapping[];
  deleted: { merchantKey: string; ownerUserName: string | null }[];
};

/** Natural key: merchantKey. "Always skip this merchant". */
export type SkipRule = {
  merchantKey: string;
  reason: ImportSkipReason;
};
