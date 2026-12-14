"use client";

import { shallowEqual, useSelector } from "react-redux";
import { AppState } from "@/store";
import { cn } from "@/style/utils";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { qboAccountSelect } from "@/app/qbo/account/qboAccountSelect";
import { importMapSelect } from "@/app/qbo/importCCTxn/importMapSelect";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import { accountIdsUsedForMerchant } from "@/app/qbo/importCCTxn/_lib/importAccountUtils";
import { suggestAccountIds } from "@/app/qbo/importCCTxn/_lib/importSuggestUtils";
import { OptionPicker } from "@/app/qbo/importCCTxn/_components/OptionPicker";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

/**
 * The expense account for one of the cardholder's transactions. Only active expense accounts are
 * offered, and there is no way to create one. A shaded account was filled in from another
 * transaction of the same merchant, not looked at for this one. Nothing is saved until Save.
 */
export function EntryAccountPicker({ rowId }: { rowId: string }) {
  const view = useSelector(
    (state: AppState) => ccTxnEntrySelect.entryView(state, rowId),
    shallowEqual,
  );
  const accountChoices = useSelector(importMapSelect.accountChoices);
  const accountMap = useSelector(qboAccountSelect.accountMap);
  const merchantMappings = useSelector(importCCTxnMappingSelect.merchantMappings);
  const merchantMappingMap = useSelector(importCCTxnMappingSelect.merchantMappingMap);
  const mayWrite = useSelector(userCapabilitiesSelect.allows)(can.ccTransactionEntries.write);
  const { setDraftValue } = useCcTxnEntry({ autoLoad: false });

  if (!view) return null;

  const mapping = merchantMappingMap.get(view.merchantKey) ?? null;
  const suggestedAccountIds = new Set([
    ...suggestAccountIds({ merchantMappings, merchantKey: view.merchantKey }),
    ...(mapping ? accountIdsUsedForMerchant(mapping) : []),
  ]);

  return (
    <div className="flex min-w-52 items-center gap-2 xl:min-w-0">
      <div
        className={cn(
          "min-w-0 flex-1 rounded-md",
          view.accountSource === "inferred" && "bg-secondary/20 p-0.5",
        )}
      >
        <OptionPicker
          className="w-full"
          options={accountChoices.map((account) => ({
            id: account.Id,
            label: account.FullyQualifiedName,
          }))}
          suggestedIds={suggestedAccountIds}
          value={view.accountId}
          selectedLabel={accountMap.get(view.accountId)?.FullyQualifiedName ?? null}
          placeholder="Expense account"
          disabled={!mayWrite}
          onSelectAction={(accountId) =>
            setDraftValue({ rowId, merchantKey: view.merchantKey, field: "accountId", value: accountId })
          }
        />
      </div>
    </div>
  );
}
