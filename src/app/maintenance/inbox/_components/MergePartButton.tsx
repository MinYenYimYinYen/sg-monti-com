"use client";

import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Merge } from "lucide-react";
import { getAllMaintenanceIssues } from "@/app/equipment/maintenanceIssue/maintenanceIssueSlice";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import type { Part } from "@/app/equipment/graph/graphTypes";
import { partMergeProblem } from "@/app/equipment/part/partMergeLogic";
import { assessMergePart, mergePart } from "@/app/equipment/part/partSlice";
import type { PartMergeAssessment } from "@/app/equipment/part/PartTypes";
import { partPathLabel } from "@/app/maintenance/inbox/_lib/inboxLogic";
import { parentCandidates } from "@/app/maintenance/inbox/_lib/manageEditLogic";
import { revealPart } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { useAppDispatch } from "@/lib/hooks/redux";
import { can } from "@/permission/can";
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

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** What the merge would move, in a sentence. */
function describeMove({ assessment, survivor }: { assessment: PartMergeAssessment; survivor: string }): string {
  const moved: string[] = [];
  if (assessment.workLines > 0) {
    moved.push(
      `${plural(assessment.workLines, "work line", "work lines")} on ${plural(assessment.issues, "issue", "issues")}`,
    );
  }
  if (assessment.childParts > 0) moved.push(plural(assessment.childParts, "sub-part", "sub-parts"));
  return moved.length > 0 ? `${moved.join(" and ")} will move to ${survivor}.` : `Nothing is recorded on it yet.`;
}

/**
 * Merges a duplicate part into another part of its class: its work lines and sub-parts move to the
 * survivor, which keeps its own name, and the duplicate is removed. Shown only to someone who holds
 * `parts.delete` (a merge removes a record and rewrites history). Quiet, like Delete.
 */
export function MergePartButton({ item }: { item: Part }) {
  const allows = useSelector(userCapabilitiesSelect.allows);
  const [open, setOpen] = useState(false);

  if (!allows(can.parts.delete)) return null;
  return (
    <>
      <Button type="button" size="sm" variant="destructive" intensity="ghost" onClick={() => setOpen(true)}>
        <Merge className="size-4" /> Merge into...
      </Button>
      {open && <MergePartDialog item={item} onClose={() => setOpen(false)} />}
    </>
  );
}

function MergePartDialog({ item, onClose }: { item: Part; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const parts = useSelector(equipmentGraphSelect.parts);

  const [intoKey, setIntoKey] = useState("");
  // Kept with the survivor it was asked for, so an answer for a part Kevin has since left is ignored.
  const [answer, setAnswer] = useState<{ intoKey: string; assessment: PartMergeAssessment } | null>(null);
  const [isMerging, setIsMerging] = useState(false);

  // Any other active part of the class that is not inside this one.
  const options = parentCandidates(
    item.partKey,
    parts
      .filter((part) => part.classKey === item.classKey && !part.retired)
      .map((part) => ({ key: part.partKey, parentKey: part.parentPartKey, part })),
  )
    .filter(({ part }) => part.partKey !== item.partKey)
    .map(({ part }) => ({ value: part.partKey, label: partPathLabel(part) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  // The reason is known here already, so it shows without waiting for the server.
  const localProblem = intoKey ? partMergeProblem({ fromKey: item.partKey, intoKey, parts }) : null;
  const survivor = parts.find((part) => part.partKey === intoKey);

  const assessment = answer?.intoKey === intoKey ? answer.assessment : null;

  useEffect(() => {
    if (!intoKey || localProblem) return;
    let isCurrent = true;
    dispatch(
      assessMergePart({
        params: { fromKey: item.partKey, intoKey },
        // What points at a part can change between two clicks, so ask again every time.
        config: { force: true, showLoading: false },
      }),
    ).then((result) => {
      if (isCurrent && assessMergePart.fulfilled.match(result)) setAnswer({ intoKey, assessment: result.payload });
    });
    return () => {
      isCurrent = false;
    };
  }, [dispatch, item.partKey, intoKey, localProblem]);

  const problem = localProblem ?? assessment?.problem ?? null;
  const canMerge = Boolean(intoKey) && assessment !== null && problem === null && !isMerging;

  async function handleMerge() {
    if (!canMerge) return;
    setIsMerging(true);
    const result = await dispatch(
      mergePart({
        params: { fromKey: item.partKey, intoKey },
        config: { force: true, loadingMsg: "Merging..." },
      }),
    );
    if (result.meta.requestStatus !== "fulfilled") {
      // The thunk has already said why.
      setIsMerging(false);
      return;
    }
    // The work lines now name the survivor: bring the issues up to date, and show where it went.
    dispatch(getAllMaintenanceIssues({ params: {}, config: { force: true, showLoading: false } }));
    dispatch(revealPart(intoKey));
    onClose();
  }

  const label = partPathLabel(item);
  return (
    <Dialog open onOpenChange={(next) => !next && !isMerging && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Merge {label} into another part</DialogTitle>
          <DialogDescription>
            Use this for a duplicate, such as a misspelled name. Its work lines and sub-parts move to the part you
            pick, which keeps its own name, and {item.name} is removed. This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-1">
          <Label htmlFor="merge-into">Keep this part</Label>
          <Combobox
            id="merge-into"
            options={options}
            value={intoKey}
            onChange={setIntoKey}
            placeholder="Choose the part to keep"
          />
        </div>

        {intoKey && problem && <p className="text-sm text-destructive">{problem}</p>}
        {intoKey && !problem && assessment === null && (
          <p className="text-sm text-muted-foreground">Checking what would move...</p>
        )}
        {intoKey && !problem && assessment !== null && survivor && (
          <p className="text-sm">{describeMove({ assessment, survivor: partPathLabel(survivor) })}</p>
        )}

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
