import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import { ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { RowEntryChange, SaveMyEntriesResult } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";

// The cardholder's own ops. Every one works on the caller's rows only: the rows on cards assigned
// to the caller, found on the server. None of them writes to QuickBooks, and none can create a
// vendor or an account. The accountant works any row through the importCCTxn ops instead.
export interface CcTxnEntryContract extends ApiContract {
  // The caller's pending charges, mapped and unmapped, so they can edit what they entered.
  getMyOpenRows: {
    params: Record<string, never>;
    result: DataResponse<ImportRow[]>;
  };
  // Fills a missing vendor or default account on the shared mapping of each row's merchant, sets
  // the row's own account, flags a vendor that differs from the saved one, and stores the note.
  // Never replaces an existing vendor. A row that is refused comes back in `failures`.
  saveMyEntries: {
    params: { rowChanges: RowEntryChange[] };
    result: DataResponse<SaveMyEntriesResult>;
  };
  // Clears the caller's own account, flag and note on one row. Never removes a shared mapping.
  clearMyEntry: {
    params: { rowId: string };
    result: DataResponse<ImportRow>;
  };
}
