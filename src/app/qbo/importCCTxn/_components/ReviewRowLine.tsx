"use client";

import { useSelector } from "react-redux";
import { AppState } from "@/store";
import { importDecisionSelect } from "@/app/qbo/importCCTxn/decisions/importDecisionSelect";
import { isEditableStatus } from "@/app/qbo/importCCTxn/_lib/importReviewRunUtils";
import { MapRowLine } from "@/app/qbo/importCCTxn/_components/MapRowLine";
import { StuckRowLine } from "@/app/qbo/importCCTxn/_components/StuckRowLine";

/**
 * One row of the review page. Pending and failed rows are edited like any other row. Unknown and
 * posting rows only offer a look in QuickBooks. Key it on rowId and pass only the id.
 */
export function ReviewRowLine({ rowId }: { rowId: string }) {
  const status = useSelector(
    (state: AppState) => importDecisionSelect.reviewRow(state, rowId)?.status,
  );
  if (status === undefined) return null;
  return isEditableStatus(status) ? <MapRowLine rowId={rowId} /> : <StuckRowLine rowId={rowId} />;
}
