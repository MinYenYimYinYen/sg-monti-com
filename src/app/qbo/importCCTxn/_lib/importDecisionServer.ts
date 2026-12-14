import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { AppError } from "@/lib/errors/AppError";
import { ImportRowModel } from "@/app/qbo/importCCTxn/models/ImportRowModel";
import {
  ImportMerchantMappingModel,
  ImportSkipRuleModel,
} from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import { buildMerchantKey } from "@/app/qbo/importCCTxn/_lib/importMerchantKey";
import { MerchantMapping, SkipRule } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import {
  DecisionFailure,
  MappingDecision,
  SaveDecisionsParams,
  SaveDecisionsResult,
} from "@/app/qbo/importCCTxn/types/ImportDecisionTypes";
import {
  validateMerchantMapping,
  validateSkipRule,
} from "@/app/qbo/importCCTxn/_lib/importMappingUtils";
import { storeMerchantMapping } from "@/app/qbo/importCCTxn/_lib/importMappingSaveServer";
import {
  resolveImportRowFlag,
  setImportRowAccount,
  skipPendingRowsForMerchant,
} from "@/app/qbo/importCCTxn/_lib/importRowAccessServer";
import { DEFAULT_MANUAL_SKIP_REASON } from "@/app/qbo/importCCTxn/_lib/importSkipUtils";

// Applies everything decided on the Map tab in one request. It writes only our own collections,
// never QuickBooks. Each part is applied on its own: a part that is refused is reported in
// `failures` and does not stop the others, so the browser can keep it in the draft.

function messageOf(error: unknown): string {
  // Operational errors are written for the user. Anything else is a bug, so it stays generic.
  return error instanceof AppError && error.isOperational
    ? error.message
    : "That could not be saved. Try again.";
}

async function saveMappingDecisions(
  mappingDecisions: MappingDecision[],
): Promise<{ merchantMappings: MerchantMapping[]; failures: DecisionFailure[] }> {
  const merchantMappings: MerchantMapping[] = [];
  const failures: DecisionFailure[] = [];

  for (const decision of mappingDecisions) {
    const problems = validateMerchantMapping({
      merchantKey: decision.merchantKey,
      ownerUserName: null,
      ...(decision.vendorId === undefined ? {} : { vendorId: decision.vendorId }),
      ...(decision.defaultAccountId === undefined
        ? {}
        : { defaultAccountId: decision.defaultAccountId }),
      otherAccountIds: [],
      confirmedMerchants: decision.confirmedDescriptions,
    });
    if (problems.length > 0) {
      failures.push({ merchantKey: decision.merchantKey, rowId: null, message: problems.join(" ") });
      continue;
    }
    try {
      merchantMappings.push(
        await storeMerchantMapping({
          merchantKey: decision.merchantKey,
          ownerUserName: null,
          vendorId: decision.vendorId,
          defaultAccountId: decision.defaultAccountId,
          otherAccountIds: null,
          confirmedMerchants: decision.confirmedDescriptions,
        }),
      );
    } catch (error) {
      failures.push({ merchantKey: decision.merchantKey, rowId: null, message: messageOf(error) });
    }
  }
  return { merchantMappings, failures };
}

async function saveRowChanges({
  rowAccountDecisions,
}: Pick<SaveDecisionsParams, "rowAccountDecisions">): Promise<{
  rows: ImportRow[];
  failures: DecisionFailure[];
}> {
  const rows: ImportRow[] = [];
  const failures: DecisionFailure[] = [];

  for (const { rowId, accountId } of rowAccountDecisions) {
    try {
      rows.push(await setImportRowAccount({ rowId, accountId }));
    } catch (error) {
      failures.push({ merchantKey: null, rowId, message: messageOf(error) });
    }
  }
  return { rows, failures };
}

/**
 * Clears the flags the accountant resolved. It runs after the mappings and row accounts are
 * stored, and judges each row against what is stored now (the merchant's mapping, the row's own
 * account), not against what the browser says, so a flag is never cleared on a row that still
 * cannot post. A refused row is reported and keeps its flag.
 */
async function resolveFlags(
  resolveFlagRowIds: string[],
): Promise<{ rows: ImportRow[]; failures: DecisionFailure[] }> {
  const rows: ImportRow[] = [];
  const failures: DecisionFailure[] = [];
  if (resolveFlagRowIds.length === 0) return { rows, failures };

  const docs = await ImportRowModel.find({ rowId: { $in: resolveFlagRowIds } }).lean();
  const storedRows = cleanMongoArray(docs) as ImportRow[];
  const mappingDocs = await ImportMerchantMappingModel.find({
    ownerUserName: null,
    merchantKey: { $in: [...new Set(storedRows.map((row) => buildMerchantKey(row.description)))] },
  }).lean();
  const mappingMap = new Map(
    (cleanMongoArray(mappingDocs) as MerchantMapping[]).map((mapping) => [mapping.merchantKey, mapping]),
  );

  for (const row of storedRows) {
    const mapping = mappingMap.get(buildMerchantKey(row.description));
    try {
      rows.push(
        await resolveImportRowFlag({
          rowId: row.rowId,
          hasVendor: Boolean(mapping?.vendorId),
          hasAccount: Boolean(row.accountId || mapping?.defaultAccountId),
        }),
      );
    } catch (error) {
      failures.push({ merchantKey: null, rowId: row.rowId, message: messageOf(error) });
    }
  }
  return { rows, failures };
}

async function saveSkipRules(
  skipRuleMerchantKeys: string[],
): Promise<{ skipRules: SkipRule[]; failures: DecisionFailure[] }> {
  const skipRules: SkipRule[] = [];
  const failures: DecisionFailure[] = [];

  for (const merchantKey of skipRuleMerchantKeys) {
    const skipRule: SkipRule = { merchantKey, reason: DEFAULT_MANUAL_SKIP_REASON };
    const problems = validateSkipRule(skipRule);
    if (problems.length > 0) {
      failures.push({ merchantKey, rowId: null, message: problems.join(" ") });
      continue;
    }
    try {
      const saved = await ImportSkipRuleModel.findOneAndUpdate(
        { merchantKey },
        { $set: { reason: skipRule.reason } },
        { upsert: true, new: true },
      ).lean();
      // The rule also covers rows imported before it existed.
      await skipPendingRowsForMerchant({ merchantKey, skipReason: skipRule.reason });
      skipRules.push(cleanMongoObject(saved!) as SkipRule);
    } catch (error) {
      failures.push({ merchantKey, rowId: null, message: messageOf(error) });
    }
  }
  return { skipRules, failures };
}

export async function saveDecisions(params: SaveDecisionsParams): Promise<SaveDecisionsResult> {
  await connectToMongoDB();

  const mappingResult = await saveMappingDecisions(params.mappingDecisions);
  const rowResult = await saveRowChanges(params);
  // After the mappings and row accounts: a flag is only cleared against what is stored now.
  const flagResult = await resolveFlags(params.resolveFlagRowIds);
  const skipRuleResult = await saveSkipRules(params.skipRuleMerchantKeys);

  return {
    merchantMappings: mappingResult.merchantMappings,
    skipRules: skipRuleResult.skipRules,
    // A row can appear twice (its account, then its cleared flag): the later copy is the newer.
    rows: [...rowResult.rows, ...flagResult.rows],
    failures: [
      ...mappingResult.failures,
      ...rowResult.failures,
      ...flagResult.failures,
      ...skipRuleResult.failures,
    ],
  };
}
