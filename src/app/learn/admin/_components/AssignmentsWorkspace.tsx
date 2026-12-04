"use client";

import { useState } from "react";
import { AssignmentRemoveDialog } from "@/app/learn/admin/_components/AssignmentRemoveDialog";
import { LearnerAssignments } from "@/app/learn/admin/_components/LearnerAssignments";
import { LearnerList } from "@/app/learn/admin/_components/LearnerList";
import { SaveNotice } from "@/app/learn/admin/_components/SaveNotice";
import { useAssignmentsDeps } from "@/app/learn/admin/useAssignmentsDeps";

/**
 * The assignments screen: learners on the left, the selected learner's decks on the right. Each
 * column scrolls on its own, because the root layout clips overflow. This is the one place that
 * loads the screen's data (`useAssignmentsDeps`), inside the gates the page wraps it in.
 *
 * The selection is only what the manager is looking at, so it stays local. A learner who is gone
 * (a deleted user) is simply not found, and the right column asks for a selection again.
 */
export function AssignmentsWorkspace() {
  useAssignmentsDeps();
  const [selectedUserName, setSelectedUserName] = useState<string | null>(null);

  return (
    <div className="flex h-full min-h-0">
      <div className="h-full w-80 shrink-0 overflow-y-auto border-r border-border">
        <div className="p-6">
          <LearnerList selectedUserName={selectedUserName} onSelectAction={setSelectedUserName} />
        </div>
      </div>
      <div className="h-full min-w-0 flex-1 overflow-y-auto">
        <div className="px-6 pt-6">
          <SaveNotice />
        </div>
        {selectedUserName === null ? (
          <p className="p-6 text-sm text-muted-foreground">Select a learner to see their decks.</p>
        ) : (
          <LearnerAssignments key={selectedUserName} userName={selectedUserName} />
        )}
      </div>
      <AssignmentRemoveDialog />
    </div>
  );
}
