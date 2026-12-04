"use client";

import { X } from "lucide-react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { useDeckAssignmentActions } from "@/app/studyDecks/deckAssignments/useDeckAssignmentActions";
import { learnerSelect } from "@/app/learn/admin/learnerSelect";
import { describeGrantedAccess, describeLearnerName } from "@/app/learn/admin/_lib/assignmentScreenLogic";

/**
 * Says so when an assignment also gave the learner study access, because the manager asked for a
 * deck and not for a permission. It stays until dismissed, since it explains something that may
 * puzzle the learner (a pending screen that needs "check again").
 */
export function SaveNotice() {
  const notice = useSelector(deckAssignmentSelect.saveNotice);
  const learnerByUserName = useSelector(learnerSelect.learnerByUserName);
  const { dismissSaveNotice } = useDeckAssignmentActions();

  if (notice === null) return null;
  const learner = learnerByUserName.get(notice.userName);
  const learnerName = learner === undefined ? notice.userName : describeLearnerName(learner.user);

  return (
    <div className="flex items-start justify-between gap-3 rounded-md border border-border bg-accent/10 p-3 text-sm">
      <p>{describeGrantedAccess({ learnerName, grantedCapabilities: notice.grantedCapabilities })}</p>
      <Button size="icon" variant="primary" intensity="ghost" aria-label="Dismiss" onClick={dismissSaveNotice}>
        <X />
      </Button>
    </div>
  );
}
