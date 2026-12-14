import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { ImportRowModel } from "@/app/qbo/importCCTxn/models/ImportRowModel";
import { ImportMerchantMappingModel } from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import { MerchantMapping } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import {
  EntryFailure,
  RowEntryChange,
  SaveMyEntriesResult,
} from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";
import {
  dedupeRowChanges,
  failedRowIdSet,
  isFlagMissingNote,
  merchantKeyOf,
  validateRowChanges,
} from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryChangeUtils";
import {
  MappingFill,
  planMappingFills,
  planRowWrites,
  RowWrite,
} from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryPlanUtils";
import { loadMyEditableRows } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryServer";

// Server only. Saves what a cardholder entered on their own rows. It writes our own collections
// only, never QuickBooks, and it cannot create a vendor or an account: a pick is just an id. A
// wrong id is caught by the pre-flight before anything is posted.

async function loadSharedMappings(merchantKeys: string[]): Promise<Map<string, MerchantMapping>> {
  const docs = await ImportMerchantMappingModel.find({
    ownerUserName: null,
    merchantKey: { $in: merchantKeys },
  }).lean();
  const mappings = cleanMongoArray(docs) as MerchantMapping[];
  return new Map(mappings.map((mapping) => [mapping.merchantKey, mapping]));
}

/**
 * Fills a missing part, never replaces one. The mapping is created empty first if it is new
 * (idempotent), then each part is set only where it is still missing, in the same atomic update.
 * So two people picking at once cannot overwrite each other, and a vendor the accountant set a
 * moment ago stays. A cardholder-written mapping starts with no confirmed descriptions (A9).
 */
async function fillMappingParts(fill: MappingFill): Promise<void> {
  const filter = { merchantKey: fill.merchantKey, ownerUserName: null };
  await ImportMerchantMappingModel.updateOne(
    filter,
    { $setOnInsert: { otherAccountIds: [], confirmedMerchants: [] } },
    { upsert: true },
  );
  if (fill.vendorId !== undefined) {
    await ImportMerchantMappingModel.updateOne(
      { ...filter, $or: [{ vendorId: { $exists: false } }, { vendorId: "" }] },
      { $set: { vendorId: fill.vendorId } },
    );
  }
  if (fill.defaultAccountId !== undefined) {
    await ImportMerchantMappingModel.updateOne(
      { ...filter, $or: [{ defaultAccountId: { $exists: false } }, { defaultAccountId: "" }] },
      { $set: { defaultAccountId: fill.defaultAccountId } },
    );
  }
}

async function applyRowWrite(write: RowWrite): Promise<ImportRow | null> {
  const update: Record<string, unknown> = {};
  if (Object.keys(write.set).length > 0) update.$set = write.set;
  if (write.unset.length > 0) {
    update.$unset = Object.fromEntries(write.unset.map((field) => [field, 1]));
  }
  // The status is in the filter, so a row claimed for posting a moment ago is not changed.
  const saved = await ImportRowModel.findOneAndUpdate(
    { rowId: write.rowId, status: "pending" },
    update,
    { new: true },
  ).lean();
  if (!saved) return null;
  const row = cleanMongoObject(saved) as ImportRow;
  // The browser matches rows to mappings by merchant key, so it gets today's key, as on load.
  return { ...row, merchantKey: merchantKeyOf(row) };
}

/**
 * Every change that is refused, before anything is written. A row that is not theirs reads like a
 * missing one. A help choice of "other" with no note (in the change or already saved) is refused.
 */
function refuseUnusableChanges({
  rowChanges,
  rows,
}: {
  rowChanges: RowEntryChange[];
  rows: Map<string, ImportRow>;
}): EntryFailure[] {
  const failures: EntryFailure[] = [];
  for (const change of rowChanges) {
    const row = rows.get(change.rowId);
    if (!row) {
      failures.push({
        rowId: change.rowId,
        message: "That row is not one of yours to change, or it is no longer waiting.",
      });
    } else if (
      isFlagMissingNote({
        flagReason: change.flagReason,
        note: change.note,
        savedNote: row.cardholderNote,
      })
    ) {
      failures.push({ rowId: change.rowId, message: "Write a note to say what you need help with." });
    }
  }
  return failures;
}

export async function saveMyEntries({
  rowChanges,
}: {
  rowChanges: RowEntryChange[];
}): Promise<SaveMyEntriesResult> {
  const shapeFailures = validateRowChanges(rowChanges);
  const skipped = failedRowIdSet(shapeFailures);
  const changes = dedupeRowChanges(rowChanges).filter((change) => !skipped.has(change.rowId));

  const rows = await loadMyEditableRows(changes.map((change) => change.rowId));
  const ownershipFailures = refuseUnusableChanges({ rowChanges: changes, rows });
  const refused = failedRowIdSet(ownershipFailures);
  const accepted = changes.filter((change) => !refused.has(change.rowId));
  const failures = [...shapeFailures, ...ownershipFailures];
  if (accepted.length === 0) return { rows: [], failures };

  await connectToMongoDB();
  const acceptedRows = accepted.map((change) => rows.get(change.rowId)!);
  const merchantKeys = [...new Set(acceptedRows.map((row) => merchantKeyOf(row)))];

  const fills = planMappingFills({
    rows: acceptedRows,
    rowChanges: accepted,
    mappingMap: await loadSharedMappings(merchantKeys),
  });
  for (const fill of fills) await fillMappingParts(fill);

  // Judged against the mappings as they are now, so a part someone else set first is respected.
  const writes = planRowWrites({
    rows: acceptedRows,
    rowChanges: accepted,
    finalMappingMap: await loadSharedMappings(merchantKeys),
  });
  const savedRows: ImportRow[] = [];
  for (const write of writes) {
    const saved = await applyRowWrite(write);
    if (saved) savedRows.push(saved);
    else failures.push({ rowId: write.rowId, message: "That row is being posted, so it cannot change." });
  }
  return { rows: savedRows, failures };
}
