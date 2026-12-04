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
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { useDeckAssignmentActions } from "@/app/studyDecks/deckAssignments/useDeckAssignmentActions";
import { useDeckAssignmentRemoval } from "@/app/studyDecks/deckAssignments/useDeckAssignmentRemoval";
import { learnerSelect } from "@/app/learn/admin/learnerSelect";
import { describeLearnerName } from "@/app/learn/admin/_lib/assignmentScreenLogic";
import { listAffected } from "@/app/learn/admin/_lib/deletionWording";

/**
 * Confirms an unassign, or a "start fresh" (the old assignment is deleted and a new one saved in
 * its place). Both erase the learner's progress on the old assignment, so it says how much from the
 * server's assessment. Mount once; it opens when a removal has started, and everything it needs is
 * in the store. The server checks again on confirm.
 */
export function AssignmentRemoveDialog() {
  const review = useSelector(deckAssignmentSelect.removalReview);
  const assignmentByKey = useSelector(deckAssignmentSelect.docByKey);
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const learnerByUserName = useSelector(learnerSelect.learnerByUserName);
  const { cancelRemoval } = useDeckAssignmentRemoval();
  const { saveAssignment, removeAssignment } = useDeckAssignmentActions();

  const assignment = review === null ? null : (assignmentByKey.get(review.assignmentKey) ?? null);
  const deckTitle = assignment === null ? "this deck" : (deckByKey.get(assignment.deckKey)?.title ?? "this deck");
  const learner = assignment === null ? null : (learnerByUserName.get(assignment.userName) ?? null);
  const learnerName = learner === null ? (assignment?.userName ?? "the learner") : describeLearnerName(learner.user);

  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];
  const replacement = review?.replacement ?? null;
  const reviewCount = cascades.find((cascade) => cascade.entity === "reviewLog")?.count ?? 0;

  function confirm() {
    if (review === null) return;
    if (replacement === null) {
      removeAssignment(review.assignmentKey);
    } else {
      saveAssignment({ ...replacement, replacesAssignmentKey: review.assignmentKey });
    }
  }

  const title = replacement === null ? "Unassign" : "Start fresh on";

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isBlocked ? "This cannot be done" : `${title} \u201C${deckTitle}\u201D for ${learnerName}?`}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking how much progress this affects...</p>}
              {assessment !== null && isBlocked && <p>It is blocked by {listAffected(assessment.blockers)}.</p>}
              {assessment !== null && !isBlocked && (
                <>
                  <p>
                    {reviewCount > 0
                      ? `This deletes ${learnerName}'s progress on it: ${listAffected(cascades)}.`
                      : `${learnerName} has not answered anything on it yet, so no progress is lost.`}
                  </p>
                  {replacement !== null && <p>A new assignment then starts with no history.</p>}
                  <p>It cannot be undone.</p>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
          {assessment !== null && !isBlocked && review !== null && (
            <AlertDialogAction onClick={confirm}>{replacement === null ? "Unassign" : "Start fresh"}</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
