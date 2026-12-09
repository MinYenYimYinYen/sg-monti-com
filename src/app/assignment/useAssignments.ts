"use client";

import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { assignmentActions } from "@/app/assignment/assignmentSlice";
import { AssignmentDoc } from "@/app/assignment/AssignmentTypes";

type UseAssignmentsOptions = {
  /** When provided, auto-fetches assignments for these servIds (streaming-reactive, deduplicated). */
  servIds?: number[];
};

export function useAssignments({ servIds }: UseAssignmentsOptions = {}) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (!servIds || servIds.length === 0) return;
    dispatch(
      assignmentActions.getByServIds({
        params: { servIds },
        config: { loadingMsg: "Loading assignments..." },
      }),
    );
  }, [dispatch, servIds]);

  const saveAssignments = async (assignments: AssignmentDoc[]) => {
    const result = await dispatch(
      assignmentActions.saveAssignments({
        params: { assignments },
        config: { loadingMsg: "Saving assignments...", force: true },
      }),
    );
    if (!assignmentActions.saveAssignments.fulfilled.match(result)) return;

    // The save response holds only the new entries, so pull the full history for these services
    // or screens keep showing the old assignments until a browser refresh.
    const servIds = [...new Set(assignments.map((assignment) => assignment.servId))];
    dispatch(
      assignmentActions.reloadByServIds({
        params: { servIds },
        config: { loadingMsg: "Refreshing assignments..." },
      }),
    );
  };

  return { saveAssignments };
}
