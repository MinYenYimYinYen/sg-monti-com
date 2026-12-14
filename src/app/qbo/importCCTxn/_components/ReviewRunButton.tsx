"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { can } from "@/permission/can";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { useImportPost } from "@/app/qbo/importCCTxn/post/useImportPost";
import { describeRunButton } from "@/app/qbo/importCCTxn/_lib/importReviewRunUtils";

/**
 * "Post N, dismiss M". It only asks the server what the run would do: the confirmation dialog is
 * the deliberate second step, and nothing is written before it. It stays off while the draft has
 * unsaved changes, because the server posts what is stored, not what is on screen.
 */
export function ReviewRunButton() {
  const runPlan = useSelector(importDecisionSelect.runPlan);
  const hasChanges = useSelector(importDecisionSelect.hasChanges);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const { previewRows } = useImportPost();

  const postCount = runPlan.postRowIds.length;
  const dismissCount = runPlan.dismissRowIds.length;
  const mayRun = allows(can.ccExpensePlans.read) && allows(can.qboExpensePostings.write);
  const hasWork = postCount > 0 || dismissCount > 0;

  return (
    <div className="flex items-center gap-3">
      {runPlan.leftAloneCount > 0 && (
        <span className="text-xs text-muted-foreground">
          {runPlan.leftAloneCount} not ready, left as they are
        </span>
      )}
      <Button
        variant="primary"
        disabled={!mayRun || !hasWork || hasChanges}
        title={hasChanges ? "Save your changes first: posting uses what is saved." : undefined}
        onClick={() =>
          previewRows({ rowIds: runPlan.postRowIds, dismissRowIds: runPlan.dismissRowIds })
        }
      >
        {describeRunButton({ postCount, dismissCount })}
      </Button>
    </div>
  );
}
