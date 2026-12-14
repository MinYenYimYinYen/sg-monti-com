import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { qboConst } from "@/app/qbo/_lib/qboConst";
import { importCCTxnMappingActions } from "@/app/qbo/importCCTxn/importCCTxnMappingSlice";
import { ccTxnEntryActions } from "@/app/qbo/ccTxnEntry/ccTxnEntrySlice";
import { DraftField } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryDraftUtils";
import { CardholderFlagReason } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { RowEntryChange } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";

/**
 * Loads the caller's own rows and the saved merchant mappings when `autoLoad` is set, and exposes
 * actions only. It loads only the mappings, not the whole importCCTxn set: a cardholder does not
 * hold the other reads (card assignments, format accounts, skip rules).
 */
export function useCcTxnEntry({
  autoLoad,
  isQuiet = false,
}: {
  autoLoad: boolean;
  /** Loads without the loading overlay, for the nav bar's count, which runs on every page. */
  isQuiet?: boolean;
}) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!autoLoad) return;
    dispatch(
      ccTxnEntryActions.getMyOpenRows({
        params: {},
        config: { loadingMsg: "Loading your transactions...", force: true, showLoading: !isQuiet },
      }),
    );
    dispatch(
      importCCTxnMappingActions.getMerchantMappings({
        params: {},
        config: {
          loadingMsg: "Loading saved merchants...",
          staleTime: qboConst.referenceCacheTime,
          showLoading: !isQuiet,
        },
      }),
    );
  }, [autoLoad, isQuiet, dispatch]);

  const setDraftValue = ({
    rowId,
    merchantKey,
    field,
    value,
  }: {
    rowId: string;
    merchantKey: string;
    field: DraftField;
    value: string;
  }) => dispatch(ccTxnEntryActions.setDraftValue({ rowId, merchantKey, field, value }));

  // `null` is "no help needed": it withdraws a flag the person chose.
  const setFlagReason = ({
    rowId,
    merchantKey,
    flagReason,
  }: {
    rowId: string;
    merchantKey: string;
    flagReason: CardholderFlagReason | null;
  }) => dispatch(ccTxnEntryActions.setDraftFlagReason({ rowId, merchantKey, flagReason }));

  const clearDraftValue = ({ rowId, field }: { rowId: string; field: DraftField }) =>
    dispatch(ccTxnEntryActions.clearDraftValue({ rowId, field }));

  const discardDrafts = () => dispatch(ccTxnEntryActions.discardDrafts());

  // Forced and never deduplicated: a save writes. A save can fill a shared mapping, so the
  // mappings are reloaded afterwards, and every row of that merchant then shows the saved value.
  const saveEntries = (rowChanges: RowEntryChange[]) =>
    dispatch(
      ccTxnEntryActions.saveMyEntries({
        params: { rowChanges },
        config: { force: true, loadingMsg: "Saving..." },
      }),
    ).then(() =>
      dispatch(
        importCCTxnMappingActions.getMerchantMappings({
          params: {},
          config: { force: true, showLoading: false },
        }),
      ),
    );

  const clearEntry = (rowId: string) =>
    dispatch(
      ccTxnEntryActions.clearMyEntry({
        params: { rowId },
        config: { force: true, loadingMsg: "Clearing..." },
      }),
    );

  return { setDraftValue, setFlagReason, clearDraftValue, discardDrafts, saveEntries, clearEntry };
}

/** Clears the save status when the page goes away, so a later visit starts quiet. */
export function useResetCcTxnEntryStatus() {
  const dispatch = useAppDispatch();
  useEffect(
    () => () => {
      dispatch(ccTxnEntryActions.resetSaveStatus());
    },
    [dispatch],
  );
}

