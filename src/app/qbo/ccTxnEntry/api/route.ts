import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { createQboRpcHandler } from "@/app/qbo/_lib/api/createQboRpcHandler";
import { CcTxnEntryContract } from "@/app/qbo/ccTxnEntry/api/CcTxnEntryContract";
import { clearMyEntry, loadMyOpenRows } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryServer";
import { saveMyEntries } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntrySaveServer";
import { can } from "@/permission/can";

// The cardholder's ops. Nothing here talks to QuickBooks. Whose rows these are is decided on the
// server from the card assignments and the verified caller, never from the request.
const handlers: HandlerMap<CcTxnEntryContract> = {
  getMyOpenRows: {
    capability: can.ccTransactionEntries.read,
    handler: async () => {
      return { success: true, payload: await loadMyOpenRows() };
    },
  },
  saveMyEntries: {
    capability: can.ccTransactionEntries.write,
    handler: async ({ rowChanges }) => {
      return { success: true, payload: await saveMyEntries({ rowChanges }) };
    },
  },
  clearMyEntry: {
    capability: can.ccTransactionEntries.delete,
    handler: async ({ rowId }) => {
      return { success: true, payload: await clearMyEntry({ rowId }) };
    },
  },
};

export const POST = createQboRpcHandler(handlers);
