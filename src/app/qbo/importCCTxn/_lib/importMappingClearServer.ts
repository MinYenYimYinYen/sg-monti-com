import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { AppError } from "@/lib/errors/AppError";
import { ImportMerchantMappingModel } from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import {
  ClearMappingPartResult,
  MappingPart,
  MerchantMapping,
} from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import {
  buildClearUpdate,
  findMappingsHolding,
  isMappingEmpty,
} from "@/app/qbo/importCCTxn/_lib/importMappingClearUtils";

// Server only. Removes one suggestion (a vendor or an account) from every shared mapping of the
// row's merchant and its look-alikes that holds it. It never touches a QuickBooks record and
// never a row, so a row with an account of its own keeps it.

function validationError(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * Each mapping is changed with targeted operators ($unset, $pull), so posting's atomic
 * $addToSet on `otherAccountIds` is never overwritten. A mapping left with nothing is deleted,
 * and the delete re-checks that it is still empty, so something added in between is kept.
 */
export async function clearMappingPart({
  merchantKey,
  part,
  id,
}: {
  merchantKey: string;
  part: MappingPart;
  id: string;
}): Promise<ClearMappingPartResult> {
  if (id.trim().length === 0) throw validationError("Choose what to remove.");

  await connectToMongoDB();
  const docs = await ImportMerchantMappingModel.find({ ownerUserName: null }).lean();
  const targets = findMappingsHolding({
    mappings: cleanMongoArray(docs) as MerchantMapping[],
    merchantKey,
    part,
    id,
  });
  if (targets.length === 0) {
    throw validationError("That suggestion is no longer saved. Reload to see the current list.");
  }

  const result: ClearMappingPartResult = { saved: [], deleted: [] };
  for (const mapping of targets) {
    const filter = { merchantKey: mapping.merchantKey, ownerUserName: null };
    const updated = await ImportMerchantMappingModel.findOneAndUpdate(
      filter,
      buildClearUpdate({ mapping, part, id }),
      { new: true },
    ).lean();
    if (!updated) continue;

    const next = cleanMongoObject(updated) as MerchantMapping;
    if (isMappingEmpty(next)) {
      const removal = await ImportMerchantMappingModel.deleteOne({
        ...filter,
        vendorId: { $exists: false },
        defaultAccountId: { $exists: false },
        otherAccountIds: { $size: 0 },
      });
      if (removal.deletedCount > 0) {
        result.deleted.push({ merchantKey: mapping.merchantKey, ownerUserName: null });
        continue;
      }
    }
    result.saved.push(next);
  }
  return result;
}
