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
import { useStudyDeckRemoval } from "@/app/studyDecks/useStudyDeckRemoval";
import { erasesLearnerProgress, listAffected } from "@/app/learn/admin/_lib/deletionWording";

/**
 * Confirms deleting one deck. It says what goes with it (sections, cards, assignments, reviews)
 * from the server's assessment, and that learner progress is erased when it is. Mount once; it
 * opens when a removal has started. The server checks again on confirm.
 */
export function DeckRemoveDialog() {
  const review = useSelector(studyDeckSelect.removalReview);
  const deckByKey = useSelector(studyDeckSelect.docByKey);
  const { cancelRemoval, confirmRemoval } = useStudyDeckRemoval();

  const deckTitle = review === null ? "" : (deckByKey.get(review.deckKey)?.title ?? "this deck");
  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isBlocked ? "This deck cannot be deleted" : `Delete \u201C${deckTitle}\u201D?`}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking what goes with this deck...</p>}
              {assessment !== null && isBlocked && (
                <p>It is used by {listAffected(assessment.blockers)}. Remove them first, then delete the deck.</p>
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
                      It erases every learner&apos;s progress on this deck.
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
            <AlertDialogAction onClick={() => confirmRemoval(review.deckKey)}>Delete</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
