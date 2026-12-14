import { ImportRow, ImportRowStatus } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { sortRowIdsForDisplay } from "@/app/qbo/importCCTxn/_lib/importDecisionViewUtils";

// Pure logic for the review-and-post page: which rows a "post N, dismiss M" run covers.

/** Rows the page lists: everything that still needs a decision, a retry or a look in QuickBooks. */
export function isReviewableStatus(status: ImportRowStatus): boolean {
  return (
    status === "pending" || status === "failed" || status === "unknown" || status === "posting"
  );
}

/**
 * The review list in two groups: rows a cardholder asked for help with (their flag is still
 * stored), and everything else. Each group is in display order. The split reads the stored flag,
 * not the unsaved "resolved" mark, so a row does not jump groups while the accountant works: it
 * moves once a save has cleared the flag.
 */
export function splitRowsNeedingInput(rows: ImportRow[]): {
  needsInputRowIds: string[];
  otherRowIds: string[];
} {
  const flagged = rows.filter((row) => row.entryFlag !== undefined && isEditableStatus(row.status));
  const flaggedIds = new Set(flagged.map((row) => row.rowId));
  return {
    needsInputRowIds: sortRowIdsForDisplay(flagged),
    otherRowIds: sortRowIdsForDisplay(rows.filter((row) => !flaggedIds.has(row.rowId))),
  };
}

/** Rows whose vendor and account can still be edited: pending, or failed (certain not to be in QuickBooks). */
export function isEditableStatus(status: ImportRowStatus): boolean {
  return status === "pending" || status === "failed";
}

/**
 * Rows the views call ready, leaving out rows ignored by any means. An "always skip" family reads
 * as ignored too, so it never counts as ready to post.
 */
export function collectReadyRowIds(
  rowViews: Map<string, { rowId: string; isReady: boolean; isIgnored: boolean }>,
): Set<string> {
  const readyRowIds = new Set<string>();
  for (const view of rowViews.values()) {
    if (view.isReady && !view.isIgnored) readyRowIds.add(view.rowId);
  }
  return readyRowIds;
}

/** The text of the run button: "Post 5, dismiss 2", "Post 5", "Dismiss 2", or just "Post". */
export function describeRunButton({
  postCount,
  dismissCount,
}: {
  postCount: number;
  dismissCount: number;
}): string {
  if (postCount > 0 && dismissCount > 0) return `Post ${postCount}, dismiss ${dismissCount}`;
  if (postCount > 0) return `Post ${postCount}`;
  if (dismissCount > 0) return `Dismiss ${dismissCount}`;
  return "Post";
}

export type ReviewRunPlan = {
  /** Ready, not ignored, and carrying no request for help: these are previewed and posted. */
  postRowIds: string[];
  /** Ignored this session: stored as dismissed when the run is confirmed. */
  dismissRowIds: string[];
  /** Editable rows that are neither ready nor ignored. A run leaves them exactly as they are. */
  leftAloneCount: number;
};

/**
 * What one confirmed run does with the editable rows. An ignored row is dismissed whether or not
 * it is ready. A row that is not ready is not sent and not blocked: it is simply left for later,
 * so posting a finished part of a month never fails because another part is still open.
 */
export function planReviewRun({
  rows,
  readyRowIds,
  ignoredRowIds,
}: {
  rows: ImportRow[];
  readyRowIds: Set<string>;
  ignoredRowIds: Set<string>;
}): ReviewRunPlan {
  const postRowIds: string[] = [];
  const dismissRowIds: string[] = [];
  let leftAloneCount = 0;

  for (const row of rows) {
    if (!isEditableStatus(row.status)) continue;
    if (ignoredRowIds.has(row.rowId)) {
      dismissRowIds.push(row.rowId);
    } else if (readyRowIds.has(row.rowId) && row.kind === "charge" && !row.entryFlag) {
      postRowIds.push(row.rowId);
    } else {
      leftAloneCount += 1;
    }
  }
  return { postRowIds, dismissRowIds, leftAloneCount };
}
