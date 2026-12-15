import { HandlerMap } from "@/lib/api/types/rpcUtils";
import { createQboRpcHandler } from "@/app/qbo/_lib/api/createQboRpcHandler";
import { ImportRowContract } from "@/app/qbo/importCCTxn/rows/api/ImportRowContract";
import { commitImport, previewImport } from "@/app/qbo/importCCTxn/_lib/importRowServer";
import {
  getImportingUserName,
  loadOpenImportRows,
} from "@/app/qbo/importCCTxn/_lib/importRowAccessServer";
import { can } from "@/permission/can";

// Nothing here talks to QuickBooks. Posting is a later phase.
const handlers: HandlerMap<ImportRowContract> = {
  // Writes nothing, but it is the first step of an import, so it needs the import write.
  previewImport: {
    capability: can.ccImportRows.write,
    handler: async ({ rows }) => {
      return { success: true, payload: await previewImport({ rows }) };
    },
  },
  commitImport: {
    capability: can.ccImportRows.write,
    handler: async ({ rows, fileName, duplicateRowNumbers }) => {
      const importedByUserName = await getImportingUserName();
      const payload = await commitImport({ rows, fileName, duplicateRowNumbers, importedByUserName });
      return { success: true, payload };
    },
  },
  getOpenRows: {
    capability: can.ccImportRows.read,
    handler: async () => {
      return { success: true, payload: await loadOpenImportRows() };
    },
  },
};

export const POST = createQboRpcHandler(handlers);
