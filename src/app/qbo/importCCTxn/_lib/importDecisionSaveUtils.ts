import { MerchantMapping } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import {
  DecisionDraft,
  DecisionViews,
  MappingDecision,
  RowAccountDecision,
  SaveDecisionsParams,
} from "@/app/qbo/importCCTxn/types/ImportDecisionTypes";
import { collapseDescription } from "@/app/qbo/importCCTxn/_lib/importMerchantKey";
import { groupRowsIntoFamilies, liveDraft } from "@/app/qbo/importCCTxn/_lib/importDecisionFamilyUtils";

// Turns the draft into the one batch a Save sends. Only rows that are not ignored make decisions.

export const emptySavePayload: SaveDecisionsParams = {
  mappingDecisions: [],
  rowAccountDecisions: [],
  resolveFlagRowIds: [],
  skipRuleMerchantKeys: [],
};

export function isSavePayloadEmpty(payload: SaveDecisionsParams): boolean {
  return (
    payload.mappingDecisions.length === 0 &&
    payload.rowAccountDecisions.length === 0 &&
    payload.resolveFlagRowIds.length === 0 &&
    payload.skipRuleMerchantKeys.length === 0
  );
}

/**
 * The descriptions a person looked at: rows whose own vendor pick is the family's vendor, and
 * inferred rows they ticked. The server adds them to the saved list, or starts the list over
 * when the vendor changed.
 */
function collectConfirmedDescriptions({
  rows,
  vendorId,
  live,
}: {
  rows: ImportRow[];
  vendorId: string;
  live: DecisionDraft;
}): string[] {
  const descriptions = new Set<string>();
  for (const row of rows) {
    const isOwnPick = live.vendorPicks.some(
      (pick) => pick.rowId === row.rowId && pick.vendorId === vendorId,
    );
    const isTicked = live.confirmedRows.some(
      (confirmed) => confirmed.rowId === row.rowId && confirmed.vendorId === vendorId,
    );
    if (isOwnPick || isTicked) descriptions.add(collapseDescription(row.description));
  }
  return [...descriptions];
}

function buildMappingDecisions({
  pendingRows,
  merchantMappingMap,
  draft,
  views,
}: {
  pendingRows: ImportRow[];
  merchantMappingMap: Map<string, MerchantMapping>;
  draft: DecisionDraft;
  views: DecisionViews;
}): MappingDecision[] {
  const live = liveDraft(draft);
  const mappingDecisions: MappingDecision[] = [];

  for (const family of groupRowsIntoFamilies({ pendingRows, merchantMappingMap })) {
    const familyView = views.familyViews.get(family.merchantKey);
    if (!familyView || familyView.isAlwaysSkip) continue;
    // A family with neither part decided has nothing to save. One part is enough: a half-mapping
    // is stored as a suggestion and finished later.
    const { vendorId, defaultAccountId } = familyView;
    if (vendorId === null && defaultAccountId === null) continue;

    const liveRows = family.rows.filter((row) => !draft.ignoredRowIds.includes(row.rowId));
    if (liveRows.length === 0) continue;

    const confirmedDescriptions =
      vendorId === null ? [] : collectConfirmedDescriptions({ rows: liveRows, vendorId, live });
    const hasChange =
      familyView.isVendorFromDraft ||
      familyView.isDefaultAccountFromDraft ||
      confirmedDescriptions.length > 0;
    if (!hasChange) continue;

    mappingDecisions.push({
      merchantKey: family.merchantKey,
      ...(vendorId === null ? {} : { vendorId }),
      ...(defaultAccountId === null ? {} : { defaultAccountId }),
      confirmedDescriptions,
    });
  }
  return mappingDecisions;
}

/**
 * A row's own account is stored only when it differs from the family default. Picking the
 * default again clears an account the row had saved before.
 */
function buildRowAccountDecisions({
  pendingRows,
  draft,
  views,
}: {
  pendingRows: ImportRow[];
  draft: DecisionDraft;
  views: DecisionViews;
}): RowAccountDecision[] {
  const live = liveDraft(draft);
  const rowsById = new Map(pendingRows.map((row) => [row.rowId, row]));
  const decisions: RowAccountDecision[] = [];

  for (const pick of live.accountPicks) {
    const row = rowsById.get(pick.rowId);
    const familyView = views.familyViews.get(pick.merchantKey);
    if (!row || !familyView) continue;

    if (pick.accountId === familyView.defaultAccountId) {
      if (row.accountId) decisions.push({ rowId: row.rowId, accountId: null });
    } else if (pick.accountId !== row.accountId) {
      decisions.push({ rowId: row.rowId, accountId: pick.accountId });
    }
  }
  return decisions;
}

/**
 * The flags to clear: rows the accountant resolved that still have one, are not ignored, and can
 * still be resolved (filled in, with nothing wrong). A flag resolved before the vendor or account
 * went missing again is left alone, and the server checks the same thing against stored data.
 */
function buildResolveFlagRowIds({
  pendingRows,
  draft,
  views,
}: {
  pendingRows: ImportRow[];
  draft: DecisionDraft;
  views: DecisionViews;
}): string[] {
  const resolved = new Set(draft.resolvedFlagRowIds);
  return pendingRows
    .filter((row) => resolved.has(row.rowId) && row.entryFlag !== undefined)
    .filter((row) => {
      const view = views.rowViews.get(row.rowId);
      return view !== undefined && !view.isIgnored && view.isReady;
    })
    .map((row) => row.rowId);
}

export function buildSavePayload({
  pendingRows,
  merchantMappingMap,
  draft,
  views,
}: {
  pendingRows: ImportRow[];
  merchantMappingMap: Map<string, MerchantMapping>;
  draft: DecisionDraft;
  views: DecisionViews;
}): SaveDecisionsParams {
  const pendingKeys = new Set(pendingRows.map((row) => row.merchantKey));

  return {
    mappingDecisions: buildMappingDecisions({ pendingRows, merchantMappingMap, draft, views }),
    rowAccountDecisions: buildRowAccountDecisions({ pendingRows, draft, views }),
    resolveFlagRowIds: buildResolveFlagRowIds({ pendingRows, draft, views }),
    skipRuleMerchantKeys: draft.alwaysSkipMerchantKeys.filter((key) => pendingKeys.has(key)),
  };
}
