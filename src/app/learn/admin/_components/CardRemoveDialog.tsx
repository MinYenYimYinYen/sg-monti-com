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
import { studyCardSelect } from "@/app/studyDecks/studySections/studyCards/studyCardSelect";
import { useStudyCardRemoval } from "@/app/studyDecks/studySections/studyCards/useStudyCardRemoval";
import { erasesLearnerProgress, listAffected } from "@/app/learn/admin/_lib/deletionWording";

/**
 * Confirms deleting one card. It says what goes with it (its reviews, and its picture when no other
 * card shows it) from the server's assessment, and that learner progress on the card is erased when
 * there is any. Mount once; it opens when a removal has started. The server checks again on confirm.
 */
export function CardRemoveDialog() {
  const review = useSelector(studyCardSelect.removalReview);
  const { cancelRemoval, confirmRemoval } = useStudyCardRemoval();

  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isBlocked ? "This card cannot be deleted" : "Delete this card?"}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking what goes with this card...</p>}
              {assessment !== null && isBlocked && (
                <p>It is used by {listAffected(assessment.blockers)}. Remove them first, then delete the card.</p>
              )}
              {assessment !== null && !isBlocked && (
                <>
                  <p>
                    {cascades.length > 0
                      ? `This also deletes ${listAffected(cascades)}.`
                      : "Nothing else is attached to it."}
                  </p>
                  {erasesLearnerProgress(cascades) && (
                    <p className="font-medium text-foreground">
                      It erases every learner&apos;s progress on this card.
                    </p>
                  )}
                  <p>It cannot be undone.</p>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
          {assessment !== null && !isBlocked && review !== null && (
            <AlertDialogAction onClick={() => confirmRemoval(review.cardKey)}>Delete</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
