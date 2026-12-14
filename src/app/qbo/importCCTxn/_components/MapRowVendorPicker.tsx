"use client";

import { useState } from "react";
import { shallowEqual, useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { Button } from "@/style/components/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/style/components/tooltip";
import { AppState } from "@/store";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { qboVendorSelect } from "@/app/qbo/vendor/qboVendorSelect";
import { importMapSelect } from "@/app/qbo/importCCTxn/importMapSelect";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { useImportDecision } from "@/app/qbo/importCCTxn/decisions/useImportDecision";
import {
  suggestVendorIds,
  suggestVendorIdsFromMappings,
} from "@/app/qbo/importCCTxn/_lib/importSuggestUtils";
import { OptionPicker } from "@/app/qbo/importCCTxn/_components/OptionPicker";
import { NewVendorDialog } from "@/app/qbo/importCCTxn/_components/NewVendorDialog";
import { ClearSuggestionDialog } from "@/app/qbo/importCCTxn/_components/ClearSuggestionDialog";

/**
 * The vendor for one transaction. Picking one maps the whole merchant family, so the other rows
 * of the family show it at once. Nothing is saved until the Save button.
 */
export function MapRowVendorPicker({ rowId }: { rowId: string }) {
  const row = useSelector((state: AppState) => importDecisionSelect.pendingRow(state, rowId));
  const view = useSelector(
    (state: AppState) => importDecisionSelect.rowView(state, rowId),
    shallowEqual,
  );
  const vendorChoices = useSelector(importMapSelect.vendorChoices);
  const vendorMap = useSelector(qboVendorSelect.vendorMap);
  const merchantMappings = useSelector(importCCTxnMappingSelect.merchantMappings);
  // Creating a vendor writes to the live books, so it follows the QuickBooks vendor write.
  const canCreateVendor = useSelector(userCapabilitiesSelect.allows)(
    can.qboVendors.write,
  );
  const { pickVendor } = useImportDecision();
  const [isNewVendorOpen, setIsNewVendorOpen] = useState(false);
  const [vendorToRemove, setVendorToRemove] = useState<string | null>(null);
  // Removing a saved suggestion changes it for everyone, so it is the accountant's alone (A3).
  const canRemoveSuggestion = useSelector(userCapabilitiesSelect.allows)(
    can.ccMerchantMappings.delete,
  );

  if (!row || !view) return null;

  // Suggestions a saved mapping put here can be removed; name matches from the vendor list cannot.
  const savedVendorIds = suggestVendorIdsFromMappings({
    merchantMappings,
    merchantKey: view.merchantKey,
  });
  const suggestedVendorIds = new Set([
    ...suggestVendorIds({ vendors: vendorChoices, merchantKey: view.merchantKey }),
    ...savedVendorIds,
  ]);

  const choose = (vendorId: string) =>
    pickVendor({
      rowId,
      merchantKey: view.merchantKey,
      vendorId,
      storedVendorId: view.storedVendorId === "" ? null : view.storedVendorId,
    });

  return (
    <div className="flex min-w-52 items-center gap-2 xl:min-w-0">
      <OptionPicker
        className="w-full min-w-0 flex-1"
        options={vendorChoices.map((vendor) => ({ id: vendor.Id, label: vendor.DisplayName }))}
        suggestedIds={suggestedVendorIds}
        value={view.vendorId}
        selectedLabel={vendorMap.get(view.vendorId)?.DisplayName ?? null}
        placeholder="Vendor"
        onSelectAction={choose}
        disabled={view.isIgnored}
        removableIds={canRemoveSuggestion ? savedVendorIds : undefined}
        onRemoveAction={setVendorToRemove}
      />
      {canCreateVendor && !view.isIgnored && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                // A cardholder who does not know the vendor leaves the accountant to find it or
                // add it, so the button stands out on that row.
                variant="primary"
                intensity={row.entryFlag?.reason === "unknownVendor" ? "solid" : "soft"}
                size="icon"
                className="shrink-0"
                aria-label="New vendor"
                onClick={() => setIsNewVendorOpen(true)}
              >
                <Plus />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {row.entryFlag?.reason === "unknownVendor"
                ? "The cardholder does not know this vendor. Check the list, or add it."
                : "New vendor"}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
      {vendorToRemove !== null && (
        <ClearSuggestionDialog
          merchantKey={view.merchantKey}
          part="vendor"
          id={vendorToRemove}
          label={vendorMap.get(vendorToRemove)?.DisplayName ?? vendorToRemove}
          onCloseAction={() => setVendorToRemove(null)}
        />
      )}
      {isNewVendorOpen && (
        <NewVendorDialog
          merchantDescription={row.description}
          onUseVendorAction={(vendorId) => {
            choose(vendorId);
            setIsNewVendorOpen(false);
          }}
          onCloseAction={() => setIsNewVendorOpen(false)}
        />
      )}
    </div>
  );
}
