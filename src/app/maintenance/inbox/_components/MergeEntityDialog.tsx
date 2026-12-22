"use client";

import { useState } from "react";
import type { MergeCheck } from "@/app/equipment/_lib/mergeCheck";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/style/components/dialog";
import { Label } from "@/style/components/label";

type MergeEntityDialogProps = {
  title: string;
  description: string;
  /** Label over the picker, for example "Keep this equipment". */
  fieldLabel: string;
  placeholder: string;
  options: { value: string; label: string }[];
  /** The verdict for keeping `intoKey`, worked out from what is already loaded. */
  check: (intoKey: string) => MergeCheck;
  /** What the merge would move, in a sentence. */
  describeMove: (intoKey: string) => string;
  /** Runs the merge. Resolves true when it went through (the thunk has already said why when it did not). */
  merge: (intoKey: string) => Promise<boolean>;
  onClose: () => void;
};

/**
 * The dialog shared by merging equipment and merging classes. Everything is loaded in the store, so
 * the verdict, the clashes and the preview come from selectors without asking the server; the server
 * runs the same check again on the merge and stays the authority.
 */
export function MergeEntityDialog({
  title,
  description,
  fieldLabel,
  placeholder,
  options,
  check,
  describeMove,
  merge,
  onClose,
}: MergeEntityDialogProps) {
  const [intoKey, setIntoKey] = useState("");
  const [isMerging, setIsMerging] = useState(false);

  const verdict = intoKey ? check(intoKey) : null;
  const canMerge = Boolean(intoKey) && verdict?.problem === null && !isMerging;

  async function handleMerge() {
    if (!canMerge) return;
    setIsMerging(true);
    const done = await merge(intoKey);
    if (done) onClose();
    else setIsMerging(false);
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !isMerging && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          <Label htmlFor="merge-into">{fieldLabel}</Label>
          <Combobox id="merge-into" options={options} value={intoKey} onChange={setIntoKey} placeholder={placeholder} />
        </div>

        {verdict?.problem && <p className="text-sm text-destructive">{verdict.problem}</p>}
        {verdict && verdict.clashes.length > 0 && (
          <ul className="list-disc pl-5 text-sm">
            {verdict.clashes.map((clash) => (
              <li key={`${clash.moveKey}-${clash.keepKey}`}>{clash.label}</li>
            ))}
          </ul>
        )}
        {verdict && verdict.problem === null && <p className="text-sm">{describeMove(intoKey)}</p>}

        <DialogFooter>
          <Button type="button" variant="outline" disabled={isMerging} onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" variant="primary" disabled={!canMerge} onClick={handleMerge}>
            Merge
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
