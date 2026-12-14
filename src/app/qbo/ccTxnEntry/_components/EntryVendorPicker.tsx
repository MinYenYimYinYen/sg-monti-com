"use client";

import { shallowEqual, useSelector } from "react-redux";
import { AppState } from "@/store";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { qboVendorSelect } from "@/app/qbo/vendor/qboVendorSelect";
import { importMapSelect } from "@/app/qbo/importCCTxn/importMapSelect";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import {
  suggestVendorIds,
  suggestVendorIdsFromMappings,
} from "@/app/qbo/importCCTxn/_lib/importSuggestUtils";
import { OptionPicker } from "@/app/qbo/importCCTxn/_components/OptionPicker";
import { ccTxnEntrySelect } from "@/app/qbo/ccTxnEntry/ccTxnEntrySelect";
import { useCcTxnEntry } from "@/app/qbo/ccTxnEntry/useCcTxnEntry";

/**
 * The vendor for one of the cardholder's transactions. They can only pick from the vendors that
 * exist: there is no way to create one here (that is the accountant's, and a missing vendor is
 * reported with the help flow). Nothing is saved until the Save button. There is no X on a
 * suggestion: removing a saved suggestion is the accountant's.
 */
export function EntryVendorPicker({ rowId }: { rowId: string }) {
  const view = useSelector(
    (state: AppState) => ccTxnEntrySelect.entryView(state, rowId),
    shallowEqual,
  );
  const vendorChoices = useSelector(importMapSelect.vendorChoices);
  const vendorMap = useSelector(qboVendorSelect.vendorMap);
  const merchantMappings = useSelector(importCCTxnMappingSelect.merchantMappings);
  const mayWrite = useSelector(userCapabilitiesSelect.allows)(can.ccTransactionEntries.write);
  const { setDraftValue } = useCcTxnEntry({ autoLoad: false });

  if (!view) return null;

  const suggestedVendorIds = new Set([
    ...suggestVendorIds({ vendors: vendorChoices, merchantKey: view.merchantKey }),
    ...suggestVendorIdsFromMappings({ merchantMappings, merchantKey: view.merchantKey }),
  ]);

  return (
    <div className="flex min-w-52 items-center gap-2 xl:min-w-0">
      <OptionPicker
        className="w-full min-w-0 flex-1"
        options={vendorChoices.map((vendor) => ({ id: vendor.Id, label: vendor.DisplayName }))}
        suggestedIds={suggestedVendorIds}
        value={view.vendorId}
        selectedLabel={vendorMap.get(view.vendorId)?.DisplayName ?? null}
        placeholder="Vendor"
        disabled={!mayWrite}
        onSelectAction={(vendorId) =>
          setDraftValue({ rowId, merchantKey: view.merchantKey, field: "vendorId", value: vendorId })
        }
      />
    </div>
  );
}
