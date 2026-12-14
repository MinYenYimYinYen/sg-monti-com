import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { AppError } from "@/lib/errors/AppError";
import { loadVerifiedCaller } from "@/app/permission/_lib/capabilityLoaders";
import { ImportRowModel } from "@/app/qbo/importCCTxn/models/ImportRowModel";
import { ImportCardAssignmentModel } from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import { ImportFormatId } from "@/app/qbo/importCCTxn/types/ImportCCTxnTypes";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { cardAssignmentKey } from "@/app/qbo/importCCTxn/_lib/importMappingUtils";
import { isRowOwned, merchantKeyOf } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryChangeUtils";

// Server only. Who the caller is, which cards are theirs, and which rows they may touch. Every
// op in this module starts here: a cardholder's request is never trusted to say whose row it is.

export function entryError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/** The caller's cards as formatId:last4 keys, from the card assignments (never from the request). */
export async function loadOwnedCardKeys(): Promise<{ userName: string; ownedCardKeys: Set<string> }> {
  const { userName } = await loadVerifiedCaller();
  await connectToMongoDB();
  const assignments = await ImportCardAssignmentModel.find({ userName }).lean();
  return {
    userName,
    ownedCardKeys: new Set(assignments.map((assignment) => cardAssignmentKey(assignment))),
  };
}

/**
 * Charges on the caller's cards that are still waiting for a decision, oldest first. Mapped and
 * unmapped alike, so a cardholder can edit what they entered. A row leaves this list when the
 * accountant posts or dismisses it. The merchant key is brought up to date in memory only.
 */
export async function loadMyOpenRows(): Promise<ImportRow[]> {
  const { ownedCardKeys } = await loadOwnedCardKeys();
  if (ownedCardKeys.size === 0) return [];

  const cards = [...ownedCardKeys].map((key) => {
    const [formatId, last4] = key.split(":");
    return { formatId: formatId as ImportFormatId, last4 };
  });
  const docs = await ImportRowModel.find({ status: "pending", kind: "charge", $or: cards })
    .sort({ transactionDate: 1, rowId: 1 })
    .lean();
  return (cleanMongoArray(docs) as ImportRow[]).map((row) => ({
    ...row,
    merchantKey: merchantKeyOf(row),
  }));
}

/** The caller's rows by id. A row that is missing, not theirs or no longer pending is simply absent. */
export async function loadMyEditableRows(rowIds: string[]): Promise<Map<string, ImportRow>> {
  const { ownedCardKeys } = await loadOwnedCardKeys();
  const docs = await ImportRowModel.find({ rowId: { $in: rowIds }, status: "pending" }).lean();
  const rows = (cleanMongoArray(docs) as ImportRow[]).filter(
    (row) => row.kind === "charge" && isRowOwned({ row, ownedCardKeys }),
  );
  return new Map(rows.map((row) => [row.rowId, row]));
}

/**
 * Removes what the caller entered on one of their own rows: its own account, its note, and a help
 * flag they chose. The automatic `unexpectedVendor` flag stays: it is for the accountant, and the
 * cardholder cannot see it. Never touches a shared mapping.
 */
export async function clearMyEntry({ rowId }: { rowId: string }): Promise<ImportRow> {
  const rows = await loadMyEditableRows([rowId]);
  const ownedRow = rows.get(rowId);
  if (!ownedRow) throw entryError("That row is not one of yours to change.");

  const unset: Record<string, 1> = { accountId: 1, cardholderNote: 1 };
  if (ownedRow.entryFlag?.reason !== "unexpectedVendor") unset.entryFlag = 1;

  // The status is in the filter, so a row claimed for posting a moment ago is not changed.
  const saved = await ImportRowModel.findOneAndUpdate(
    { rowId, status: "pending" },
    { $unset: unset },
    { new: true },
  ).lean();
  if (!saved) throw entryError("That row is being posted, so it cannot change.");
  const row = cleanMongoObject(saved) as ImportRow;
  return { ...row, merchantKey: merchantKeyOf(row) };
}
