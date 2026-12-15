import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { importCCTxnMappingActions } from "@/app/qbo/importCCTxn/importCCTxnMappingSlice";
import { qboConst } from "@/app/qbo/_lib/qboConst";
import {
  CardAssignment,
  FormatAccount,
  MappingPart,
  SkipRule,
} from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";

/** Loads the four mapping lists when `autoLoad` is set (cached) and exposes actions only. */
export function useImportCCTxnMapping({ autoLoad }: { autoLoad: boolean }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!autoLoad) return;
    const config = { loadingMsg: "Loading import mappings...", staleTime: qboConst.referenceCacheTime };
    dispatch(importCCTxnMappingActions.getAssignableUsers({ params: {}, config }));
    dispatch(importCCTxnMappingActions.getCardAssignments({ params: {}, config }));
    dispatch(importCCTxnMappingActions.getFormatAccounts({ params: {}, config }));
    dispatch(importCCTxnMappingActions.getMerchantMappings({ params: {}, config }));
    dispatch(importCCTxnMappingActions.getSkipRules({ params: {}, config }));
  }, [autoLoad, dispatch]);

  const saveFormatAccount = (formatAccount: FormatAccount) =>
    dispatch(
      importCCTxnMappingActions.upsertFormatAccount({
        params: { formatAccount },
        config: { loadingMsg: "Saving format accounts..." },
      }),
    );

  const saveCardAssignment = (cardAssignment: CardAssignment) =>
    dispatch(
      importCCTxnMappingActions.upsertCardAssignment({
        params: { cardAssignment },
        config: { loadingMsg: "Saving card assignment..." },
      }),
    );

  // The picker X: removes one suggestion from the merchant's mapping and its look-alikes.
  const clearMappingPart = ({
    merchantKey,
    part,
    id,
  }: {
    merchantKey: string;
    part: MappingPart;
    id: string;
  }) =>
    dispatch(
      importCCTxnMappingActions.clearMappingPart({
        params: { merchantKey, part, id },
        config: { loadingMsg: "Removing suggestion...", force: true },
      }),
    );

  const saveSkipRule = (skipRule: SkipRule) =>
    dispatch(
      importCCTxnMappingActions.upsertSkipRule({
        params: { skipRule },
        config: { loadingMsg: "Saving skip rule..." },
      }),
    );

  const deleteSkipRule = (merchantKey: string) =>
    dispatch(
      importCCTxnMappingActions.deleteSkipRule({
        params: { merchantKey },
        config: { loadingMsg: "Deleting skip rule..." },
      }),
    );

  return {
    saveFormatAccount,
    saveCardAssignment,
    clearMappingPart,
    saveSkipRule,
    deleteSkipRule,
  };
}
