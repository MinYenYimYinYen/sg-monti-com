import { HandlerMap } from "@/lib/api/types/rpcUtils";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoArray, cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";
import { AppError } from "@/lib/errors/AppError";
import { createQboRpcHandler } from "@/app/qbo/_lib/api/createQboRpcHandler";
import { ImportCCTxnMappingContract } from "@/app/qbo/importCCTxn/api/ImportCCTxnMappingContract";
import {
  ImportCardAssignmentModel,
  ImportFormatAccountModel,
  ImportMerchantMappingModel,
  ImportSkipRuleModel,
} from "@/app/qbo/importCCTxn/models/ImportCCTxnMappingModels";
import UserModel from "@/app/auth/_models/UserModel";
import {
  AssignableUser,
  CardAssignment,
  FormatAccount,
  MerchantMapping,
  SkipRule,
} from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";
import {
  validateCardAssignment,
  validateFormatAccount,
  validateMerchantMapping,
  validateSkipRule,
} from "@/app/qbo/importCCTxn/_lib/importMappingUtils";
import { skipPendingRowsForMerchant } from "@/app/qbo/importCCTxn/_lib/importRowAccessServer";
import { validateConfirmation } from "@/app/qbo/importCCTxn/_lib/importConfirmUtils";
import { storeMerchantMapping } from "@/app/qbo/importCCTxn/_lib/importMappingSaveServer";
import { clearMappingPart } from "@/app/qbo/importCCTxn/_lib/importMappingClearServer";
import { can } from "@/permission/can";
import { loadUserNamesWithAccess } from "@/app/permission/_lib/capabilityLoaders";

function failIfInvalid(problems: string[]): void {
  if (problems.length > 0) {
    throw new AppError({
      message: problems.join(" "),
      type: "VALIDATION_ERROR",
      statusCode: 400,
    });
  }
}

const handlers: HandlerMap<ImportCCTxnMappingContract> = {
  getFormatAccounts: {
    capability: can.ccFormatAccounts.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await ImportFormatAccountModel.find({}).lean();
      return { success: true, payload: cleanMongoArray(docs) as FormatAccount[] };
    },
  },
  // Was admin only: it decides which QuickBooks card account every import posts to.
  upsertFormatAccount: {
    capability: can.ccFormatAccounts.write,
    handler: async ({ formatAccount }) => {
      failIfInvalid(validateFormatAccount(formatAccount));
      await connectToMongoDB();
      const saved = await ImportFormatAccountModel.findOneAndUpdate(
        { formatId: formatAccount.formatId },
        {
          $set: {
            accountIds: formatAccount.accountIds,
            defaultAccountId: formatAccount.defaultAccountId,
          },
        },
        { upsert: true, new: true },
      ).lean();
      return { success: true, payload: cleanMongoObject(saved!) as FormatAccount };
    },
  },

  // Staff names for the responsible-user picker, so it follows the card assignment read.
  getAssignableUsers: {
    capability: can.ccCardAssignments.read,
    handler: async () => {
      await connectToMongoDB();
      // Only users who hold some access (a pending user could not act on a card), and only the
      // name fields: email and saId never reach the browser.
      const docs = await UserModel.find()
        .select("userName firstName lastName isSuperUser isKiosk")
        .sort({ lastName: 1, firstName: 1 })
        .lean();
      const namesWithAccess = await loadUserNamesWithAccess(docs);
      const payload: AssignableUser[] = docs
        .filter((doc) => namesWithAccess.has(doc.userName))
        .map((doc) => ({
          userName: doc.userName,
          firstName: doc.firstName,
          lastName: doc.lastName,
        }));
      return { success: true, payload };
    },
  },

  getCardAssignments: {
    capability: can.ccCardAssignments.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await ImportCardAssignmentModel.find({}).lean();
      return { success: true, payload: cleanMongoArray(docs) as CardAssignment[] };
    },
  },
  upsertCardAssignment: {
    capability: can.ccCardAssignments.write,
    handler: async ({ cardAssignment }) => {
      await connectToMongoDB();
      const formatAccountDoc = await ImportFormatAccountModel.findOne({
        formatId: cardAssignment.formatId,
      }).lean();
      failIfInvalid(
        validateCardAssignment({
          cardAssignment,
          formatAccount: formatAccountDoc
            ? (cleanMongoObject(formatAccountDoc) as FormatAccount)
            : null,
        }),
      );

      // Clearing an optional field must remove it, so unset instead of storing undefined.
      const unset: Record<string, 1> = {};
      if (!cardAssignment.cardholderName) unset.cardholderName = 1;
      if (!cardAssignment.accountId) unset.accountId = 1;

      const saved = await ImportCardAssignmentModel.findOneAndUpdate(
        { formatId: cardAssignment.formatId, last4: cardAssignment.last4 },
        {
          $set: {
            userName: cardAssignment.userName,
            ...(cardAssignment.cardholderName
              ? { cardholderName: cardAssignment.cardholderName }
              : {}),
            ...(cardAssignment.accountId ? { accountId: cardAssignment.accountId } : {}),
          },
          ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
        },
        { upsert: true, new: true },
      ).lean();
      return { success: true, payload: cleanMongoObject(saved!) as CardAssignment };
    },
  },

  getMerchantMappings: {
    capability: can.ccMerchantMappings.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await ImportMerchantMappingModel.find({}).lean();
      return { success: true, payload: cleanMongoArray(docs) as MerchantMapping[] };
    },
  },
  upsertMerchantMapping: {
    capability: can.ccMerchantMappings.write,
    handler: async ({ merchantMapping }) => {
      failIfInvalid(validateMerchantMapping(merchantMapping));
      // The browser sends the descriptions it is showing. See storeMerchantMapping for how the
      // confirmed list is added to or started over.
      const saved = await storeMerchantMapping({
        merchantKey: merchantMapping.merchantKey,
        ownerUserName: merchantMapping.ownerUserName,
        vendorId: merchantMapping.vendorId,
        defaultAccountId: merchantMapping.defaultAccountId,
        otherAccountIds: merchantMapping.otherAccountIds,
        confirmedMerchants: merchantMapping.confirmedMerchants,
      });
      return { success: true, payload: saved };
    },
  },
  confirmMerchant: {
    capability: can.ccMerchantMappings.write,
    handler: async ({ merchantKey, description }) => {
      const { confirmedDescription, problem } = validateConfirmation({ merchantKey, description });
      if (problem) failIfInvalid([problem]);
      await connectToMongoDB();
      const saved = await ImportMerchantMappingModel.findOneAndUpdate(
        // A half-mapping has no vendor to confirm a description against.
        { merchantKey, ownerUserName: null, vendorId: { $exists: true, $ne: "" } },
        { $addToSet: { confirmedMerchants: confirmedDescription } },
        { new: true },
      ).lean();
      if (!saved) failIfInvalid(["That merchant has no vendor mapped yet."]);
      return { success: true, payload: cleanMongoObject(saved!) as MerchantMapping };
    },
  },
  // Accountant only (A3): the same capability as deleting a mapping, because it removes saved
  // suggestions for everyone.
  clearMappingPart: {
    capability: can.ccMerchantMappings.delete,
    handler: async ({ merchantKey, part, id }) => {
      return { success: true, payload: await clearMappingPart({ merchantKey, part, id }) };
    },
  },
  deleteMerchantMapping: {
    capability: can.ccMerchantMappings.delete,
    handler: async ({ merchantKey, ownerUserName }) => {
      await connectToMongoDB();
      await ImportMerchantMappingModel.deleteOne({ merchantKey, ownerUserName });
      return { success: true, payload: { merchantKey, ownerUserName } };
    },
  },

  getSkipRules: {
    capability: can.ccSkipRules.read,
    handler: async () => {
      await connectToMongoDB();
      const docs = await ImportSkipRuleModel.find({}).lean();
      return { success: true, payload: cleanMongoArray(docs) as SkipRule[] };
    },
  },
  upsertSkipRule: {
    capability: can.ccSkipRules.write,
    handler: async ({ skipRule }) => {
      failIfInvalid(validateSkipRule(skipRule));
      await connectToMongoDB();
      const saved = await ImportSkipRuleModel.findOneAndUpdate(
        { merchantKey: skipRule.merchantKey },
        { $set: { reason: skipRule.reason } },
        { upsert: true, new: true },
      ).lean();
      // The rule also covers rows imported before it existed. The browser applies the same
      // change to its own copy of the rows (see importRowSlice), so it needs no reload.
      await skipPendingRowsForMerchant({
        merchantKey: skipRule.merchantKey,
        skipReason: skipRule.reason,
      });
      return { success: true, payload: cleanMongoObject(saved!) as SkipRule };
    },
  },
  deleteSkipRule: {
    capability: can.ccSkipRules.delete,
    handler: async ({ merchantKey }) => {
      await connectToMongoDB();
      await ImportSkipRuleModel.deleteOne({ merchantKey });
      return { success: true, payload: { merchantKey } };
    },
  },
};

export const POST = createQboRpcHandler(handlers);
