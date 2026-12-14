"use client";

import { useSelector } from "react-redux";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/style/components/alert-dialog";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import { importRowSelect } from "@/app/qbo/importCCTxn/rows/importRowSelect";
import { useImportCCTxnMapping } from "@/app/qbo/importCCTxn/useImportCCTxnMapping";
import { describeSuggestionClear } from "@/app/qbo/importCCTxn/_lib/importMappingClearUtils";
import { MappingPart } from "@/app/qbo/importCCTxn/types/ImportCCTxnMappingTypes";

/**
 * Confirms removing one saved suggestion (the X in a picker). It says which merchants' mappings
 * hold it, which of those would be left empty and deleted, and how many open rows lose the value
 * that was filled in for them. Nothing is removed before the button. Mount it only while open.
 */
export function ClearSuggestionDialog({
  merchantKey,
  part,
  id,
  label,
  onCloseAction,
}: {
  merchantKey: string;
  part: MappingPart;
  id: string;
  /** The vendor or account name, as the user sees it in the picker. */
  label: string;
  onCloseAction: () => void;
}) {
  const mappings = useSelector(importCCTxnMappingSelect.merchantMappings);
  const openRows = useSelector(importRowSelect.editableRows);
  const { clearMappingPart } = useImportCCTxnMapping({ autoLoad: false });

  const preview = describeSuggestionClear({ mappings, openRows, merchantKey, part, id });
  const noun = part === "vendor" ? "vendor" : "account";

  const confirm = () => {
    clearMappingPart({ merchantKey, part, id });
    onCloseAction();
  };

  return (
    <AlertDialog open onOpenChange={(open) => !open && onCloseAction()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove this suggestion?</AlertDialogTitle>
          <AlertDialogDescription>
            &quot;{label}&quot; stops being suggested as the {noun} for everyone. Posted expenses
            are not changed.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 text-sm text-foreground">
          {preview.merchantKeys.length === 0 ? (
            <p>It is no longer saved for any merchant. Nothing will change.</p>
          ) : (
            <>
              <p>
                Saved for {preview.merchantKeys.length} merchant
                {preview.merchantKeys.length === 1 ? "" : "s"}:
              </p>
              <ul className="max-h-40 list-disc space-y-0.5 overflow-y-auto pl-5 font-mono text-xs">
                {preview.merchantKeys.map((key) => (
                  <li key={key}>
                    {key}
                    {preview.deletedMerchantKeys.includes(key) && (
                      <span className="font-sans text-muted-foreground">
                        {" "}
                        (nothing else saved, so its mapping is deleted)
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <p>
                {preview.rowCount === 0
                  ? "No open transactions lose a filled-in value."
                  : `${preview.rowCount} open transaction${preview.rowCount === 1 ? "" : "s"} lose${preview.rowCount === 1 ? "s" : ""} the ${noun} filled in for ${preview.rowCount === 1 ? "it" : "them"}.`}
              </p>
              {part === "vendor" && (
                <p className="text-muted-foreground">
                  Descriptions confirmed against this vendor are cleared too.
                </p>
              )}
            </>
          )}
        </div>

        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={preview.merchantKeys.length === 0} onClick={confirm}>
            Remove suggestion
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
