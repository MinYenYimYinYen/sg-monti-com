import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { AppError } from "@/lib/errors/AppError";
import { qboApi } from "@/app/qbo/_lib/api/qboApi";
import { qboQueryAll } from "@/app/qbo/_lib/api/qboQuery";
import { QboAccount } from "@/app/qbo/account/types/QboAccountTypes";
import { QboVendor } from "@/app/qbo/vendor/types/QboVendorTypes";
import { summarizeVendor } from "@/app/qbo/vendor/_lib/qboVendorUtils";
import { QboPreferences } from "@/app/qbo/preferences/types/QboPreferencesTypes";
import {
  CardAssignment,
  FormatAccount,
  MerchantMapping,
} from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import { ImportRow, RowsPreview } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { ImportRowModel } from "@/app/qbo/importCCTxn/models/ImportRowModel";
import {
  ImportCardAssignmentModel,
  ImportFormatAccountModel,
  ImportMerchantMappingModel,
} from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import { cardAssignmentKey } from "@/app/qbo/importCCTxn/_lib/importMappingUtils";
import {
  pickPostableRows,
  summarizeRowsPreview,
} from "@/app/qbo/importCCTxn/_lib/importBatchPlanUtils";
import { buildCandidates, PostContext } from "@/app/qbo/importCCTxn/_lib/importPostContextUtils";

// Server only. Reads only: this file never writes to QuickBooks. The posting code is in
// importPostServer.ts, so every write path is in one small place.

export function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

export async function loadRow(rowId: string): Promise<ImportRow> {
  await connectToMongoDB();
  const doc = await ImportRowModel.findOne({ rowId }).lean();
  if (!doc) throw validationError("That row no longer exists.");
  return cleanMongoObject(doc) as ImportRow;
}

/** Every row with the given ids, in no particular order. */
export async function loadRowsById(rowIds: string[]): Promise<ImportRow[]> {
  await connectToMongoDB();
  const docs = await ImportRowModel.find({ rowId: { $in: rowIds } }).lean();
  return cleanMongoArray(docs) as ImportRow[];
}

/**
 * Everything a posting run reads, loaded once: the mappings, card assignments and format
 * accounts from our database, and every vendor, every account and the preferences from
 * QuickBooks. A fresh read, not the browser's session copy. Checking each row against it
 * afterwards needs no more calls, so a month of rows costs the same reads as one row.
 */
export async function loadPostContext(): Promise<PostContext> {
  await connectToMongoDB();
  const [mappingDocs, cardAssignmentDocs, formatAccountDocs] = await Promise.all([
    ImportMerchantMappingModel.find({ ownerUserName: null }).lean(),
    ImportCardAssignmentModel.find({}).lean(),
    ImportFormatAccountModel.find({}).lean(),
  ]);
  const [vendors, accounts, preferencesResponse] = await Promise.all([
    qboQueryAll<QboVendor>({ entity: "Vendor", where: "Active IN (true, false)" }),
    qboQueryAll<QboAccount>({ entity: "Account", where: "Active IN (true, false)" }),
    qboApi<{ Preferences: QboPreferences }>({
      path: "/preferences",
      method: "GET",
      pathTemplate: "/preferences",
    }),
  ]);

  const mappings = cleanMongoArray(mappingDocs) as MerchantMapping[];
  const cardAssignments = cleanMongoArray(cardAssignmentDocs) as CardAssignment[];
  const formatAccounts = cleanMongoArray(formatAccountDocs) as FormatAccount[];
  return {
    mappingMap: new Map(mappings.map((mapping) => [mapping.merchantKey, mapping])),
    cardAssignmentMap: new Map(
      cardAssignments.map((cardAssignment) => [cardAssignmentKey(cardAssignment), cardAssignment]),
    ),
    formatAccountMap: new Map(formatAccounts.map((formatAccount) => [formatAccount.formatId, formatAccount])),
    vendorMap: new Map(vendors.map((vendor) => [vendor.Id, summarizeVendor(vendor)])),
    accountMap: new Map(accounts.map((account) => [account.Id, account])),
    bookCloseDate: preferencesResponse.Preferences.AccountingInfoPrefs?.BookCloseDate ?? null,
  };
}

/**
 * What posting these rows would send, without writing anything. Only charges that can still be
 * posted are looked at; anything else among the ids is left out. The rows listed as ready are
 * exactly the ones the confirmation posts. QuickBooks is not read at all when no row qualifies.
 */
export async function previewRows({ rowIds }: { rowIds: string[] }): Promise<RowsPreview> {
  const rows = pickPostableRows(await loadRowsById([...new Set(rowIds)]));
  await connectToMongoDB();
  const unsettledRowCount = await ImportRowModel.countDocuments({
    status: { $in: ["unknown", "posting"] },
  });

  if (rows.length === 0) return summarizeRowsPreview({ candidates: [], unsettledRowCount });
  const context = await loadPostContext();
  return summarizeRowsPreview({ candidates: buildCandidates({ rows, context }), unsettledRowCount });
}
