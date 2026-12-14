import { MappingPart, MerchantMapping } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { buildMerchantSuggestionKey } from "@/app/qbo/importCCTxn/_lib/importMerchantKey";

// Pure logic for the picker X, which removes one suggestion (answers A18 and A19). A suggestion
// is a vendor or an account held by a saved mapping. The X clears only that half, on every mapping
// of a look-alike merchant (same loose key) that holds it, so the suggestion really disappears.
// A mapping left with nothing at all is deleted: an empty one says nothing.

/** The write the server makes for one mapping. Plain objects, so the browser can import this file. */
export type MappingClearUpdate = {
  $set?: { confirmedMerchants: string[] };
  $unset?: { vendorId?: 1; defaultAccountId?: 1 };
  $pull?: { otherAccountIds: string };
};

export function holdsSuggestion({
  mapping,
  part,
  id,
}: {
  mapping: Pick<MerchantMapping, "vendorId" | "defaultAccountId" | "otherAccountIds">;
  part: MappingPart;
  id: string;
}): boolean {
  if (part === "vendor") return mapping.vendorId === id;
  return mapping.defaultAccountId === id || mapping.otherAccountIds.includes(id);
}

/**
 * The shared mappings of the row's merchant and of every look-alike merchant that hold the
 * suggestion. Per-user mappings are not built yet, so only the shared ones count.
 */
export function findMappingsHolding({
  mappings,
  merchantKey,
  part,
  id,
}: {
  mappings: MerchantMapping[];
  merchantKey: string;
  part: MappingPart;
  id: string;
}): MerchantMapping[] {
  const suggestionKey = buildMerchantSuggestionKey(merchantKey);
  return mappings.filter(
    (mapping) =>
      mapping.ownerUserName === null &&
      buildMerchantSuggestionKey(mapping.merchantKey) === suggestionKey &&
      holdsSuggestion({ mapping, part, id }),
  );
}

/** Nothing left to suggest: no vendor, no default account, no other accounts. */
export function isMappingEmpty(
  mapping: Pick<MerchantMapping, "vendorId" | "defaultAccountId" | "otherAccountIds">,
): boolean {
  return !mapping.vendorId && !mapping.defaultAccountId && mapping.otherAccountIds.length === 0;
}

/**
 * The mapping after the removal. Clearing the vendor also empties the confirmed descriptions,
 * because they were confirmed against that vendor. Keep this in step with buildClearUpdate, which
 * is what the server writes.
 */
export function applyClear({
  mapping,
  part,
  id,
}: {
  mapping: MerchantMapping;
  part: MappingPart;
  id: string;
}): MerchantMapping {
  const next: MerchantMapping = { ...mapping, otherAccountIds: [...mapping.otherAccountIds] };
  if (part === "vendor") {
    if (next.vendorId !== id) return mapping;
    delete next.vendorId;
    next.confirmedMerchants = [];
    return next;
  }
  if (next.defaultAccountId === id) delete next.defaultAccountId;
  next.otherAccountIds = next.otherAccountIds.filter((accountId) => accountId !== id);
  return next;
}

/** Targeted operators, not a whole-document write, so posting's atomic updates are never overwritten. */
export function buildClearUpdate({
  mapping,
  part,
  id,
}: {
  mapping: Pick<MerchantMapping, "defaultAccountId">;
  part: MappingPart;
  id: string;
}): MappingClearUpdate {
  if (part === "vendor") {
    return { $unset: { vendorId: 1 }, $set: { confirmedMerchants: [] } };
  }
  const update: MappingClearUpdate = { $pull: { otherAccountIds: id } };
  if (mapping.defaultAccountId === id) update.$unset = { defaultAccountId: 1 };
  return update;
}

/**
 * Open rows that lose a prefilled value. A vendor goes from every row of the merchant. A default
 * account goes from the rows that follow it (not from a row with an account of its own). Taking
 * an account out of the "other accounts" list loses no prefill, only a suggestion.
 */
export function countRowsLosingPrefill({
  affectedMappings,
  openRows,
  part,
  id,
}: {
  affectedMappings: MerchantMapping[];
  openRows: Pick<ImportRow, "merchantKey" | "accountId">[];
  part: MappingPart;
  id: string;
}): number {
  const mappingByKey = new Map(affectedMappings.map((mapping) => [mapping.merchantKey, mapping]));
  return openRows.filter((row) => {
    const mapping = mappingByKey.get(row.merchantKey);
    if (!mapping) return false;
    if (part === "vendor") return true;
    return mapping.defaultAccountId === id && !row.accountId;
  }).length;
}

export type SuggestionClearPreview = {
  /** Merchants whose mapping holds the suggestion. */
  merchantKeys: string[];
  /** Of those, the merchants whose mapping would be left with nothing and so deleted. */
  deletedMerchantKeys: string[];
  /** Open rows that lose a prefilled vendor or account. */
  rowCount: number;
};

/** What the confirm dialog tells the user before anything is removed. */
export function describeSuggestionClear({
  mappings,
  openRows,
  merchantKey,
  part,
  id,
}: {
  mappings: MerchantMapping[];
  openRows: Pick<ImportRow, "merchantKey" | "accountId">[];
  merchantKey: string;
  part: MappingPart;
  id: string;
}): SuggestionClearPreview {
  const affectedMappings = findMappingsHolding({ mappings, merchantKey, part, id });
  return {
    merchantKeys: affectedMappings.map((mapping) => mapping.merchantKey),
    deletedMerchantKeys: affectedMappings
      .filter((mapping) => isMappingEmpty(applyClear({ mapping, part, id })))
      .map((mapping) => mapping.merchantKey),
    rowCount: countRowsLosingPrefill({ affectedMappings, openRows, part, id }),
  };
}
