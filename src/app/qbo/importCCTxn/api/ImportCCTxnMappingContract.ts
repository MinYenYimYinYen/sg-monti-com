import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import {
  AssignableUser,
  ClearMappingPartResult,
  MappingPart,
  CardAssignment,
  FormatAccount,
  MerchantMapping,
  SkipRule,
} from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";

export interface ImportCCTxnMappingContract extends ApiContract {
  getFormatAccounts: {
    params: Record<string, never>;
    result: DataResponse<FormatAccount[]>;
  };
  upsertFormatAccount: {
    params: { formatAccount: FormatAccount };
    result: DataResponse<FormatAccount>;
  };

  getAssignableUsers: {
    params: Record<string, never>;
    result: DataResponse<AssignableUser[]>;
  };

  getCardAssignments: {
    params: Record<string, never>;
    result: DataResponse<CardAssignment[]>;
  };
  upsertCardAssignment: {
    params: { cardAssignment: CardAssignment };
    result: DataResponse<CardAssignment>;
  };

  getMerchantMappings: {
    params: Record<string, never>;
    result: DataResponse<MerchantMapping[]>;
  };
  // The picker X: removes one suggestion (the vendor, or an account) from the merchant's mapping
  // and from every look-alike merchant's mapping that holds it. A mapping left empty is deleted.
  // Never touches a row or QuickBooks.
  clearMappingPart: {
    params: { merchantKey: string; part: MappingPart; id: string };
    result: DataResponse<ClearMappingPartResult>;
  };

  getSkipRules: {
    params: Record<string, never>;
    result: DataResponse<SkipRule[]>;
  };
  upsertSkipRule: {
    params: { skipRule: SkipRule };
    result: DataResponse<SkipRule>;
  };
  deleteSkipRule: {
    params: { merchantKey: string };
    result: DataResponse<{ merchantKey: string }>;
  };
}
