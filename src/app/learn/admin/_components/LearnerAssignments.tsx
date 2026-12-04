"use client";

import { useSelector } from "react-redux";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { learnerSelect } from "@/app/learn/admin/learnerSelect";
import { AssignDeckForm } from "@/app/learn/admin/_components/AssignDeckForm";
import { AssignmentRow } from "@/app/learn/admin/_components/AssignmentRow";
import { describeLearnerName } from "@/app/learn/admin/_lib/assignmentScreenLogic";

/**
 * One learner's decks and the form to add another. Mount it with a `key` per learner so the form
 * starts fresh for each. A learner who has since left the list (a deleted user) shows nothing, and
 * the rows are keyed with the stored goal date so a save starts each date field from what was saved.
 */
export function LearnerAssignments({ userName }: { userName: string }) {
  const learnerByUserName = useSelector(learnerSelect.learnerByUserName);
  const assignmentsByUserName = useSelector(deckAssignmentSelect.docsByUserName);
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const allows = useSelector(userCapabilitiesSelect.allows);

  const learner = learnerByUserName.get(userName);
  if (learner === undefined) {
    return <p className="p-6 text-sm text-muted-foreground">Select a learner to see their decks.</p>;
  }

  const assignments = assignmentsByUserName.get(userName) ?? [];
  const canWrite = allows(can.deckAssignments.write);
  const canDelete = allows(can.deckAssignments.delete);

  return (
    <section className="flex flex-col gap-4 p-6">
      <div>
        <h2 className="text-xl font-bold">{describeLearnerName(learner.user)}</h2>
        <p className="text-sm text-muted-foreground">{learner.user.userName}</p>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Assigned decks</h3>
        {assignments.length === 0 && <p className="text-sm text-muted-foreground">No decks assigned yet.</p>}
        <ul className="flex flex-col gap-2">
          {assignments.map((assignment) => (
            <AssignmentRow
              key={`${assignment.assignmentKey}:${assignment.goalDate ?? ""}`}
              assignment={assignment}
              deckTitle={deckByKey.get(assignment.deckKey)?.title ?? "A deck that no longer exists"}
              canWrite={canWrite}
              canDelete={canDelete}
            />
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-muted-foreground">Assign a deck</h3>
        <AssignDeckForm key={userName} userName={userName} canWrite={canWrite} />
      </div>
    </section>
  );
}
