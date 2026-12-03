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
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { useStudySectionRemoval } from "@/app/studyDecks/studySections/useStudySectionRemoval";
import { erasesLearnerProgress, listAffected } from "@/app/learn/admin/_lib/deletionWording";

/**
 * Confirms deleting one section. Its cards go with it, so the dialog says how many, with their
 * reviews and the pictures nothing else shows, and that learner progress on those cards is erased.
 * For a deck's only section it adds that the deck will have none. Mount once; it opens when a
 * removal has started. The server checks again on confirm.
 */
export function SectionRemoveDialog() {
  const review = useSelector(studySectionSelect.removalReview);
  const sectionByKey = useSelector(studySectionSelect.docByKey);
  const sectionsByDeckKey = useSelector(studySectionSelect.docsByDeckKey);
  const { cancelRemoval, confirmRemoval } = useStudySectionRemoval();

  const section = review === null ? null : (sectionByKey.get(review.sectionKey) ?? null);
  const isOnlySection = section !== null && (sectionsByDeckKey.get(section.deckKey) ?? []).length === 1;
  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];
  const deletesCards = cascades.some((cascade) => cascade.entity === "studyCard");

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {isBlocked ? "This section cannot be deleted" : `Delete \u201C${section?.title ?? "this section"}\u201D?`}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking what goes with this section...</p>}
              {assessment !== null && isBlocked && (
                <p>It is used by {listAffected(assessment.blockers)}. Remove them first, then delete the section.</p>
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
                      It erases every learner&apos;s progress on those cards.
                    </p>
                  )}
                  {deletesCards && (
                    <p>
                      To keep progress when the study material gets a new edition, edit the cards in place and move
                      them between sections instead of deleting their section.
                    </p>
                  )}
                  {isOnlySection && <p>This is the deck&apos;s only section, so the deck will have none.</p>}
                  <p>It cannot be undone.</p>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
          {assessment !== null && !isBlocked && review !== null && (
            <AlertDialogAction onClick={() => confirmRemoval(review.sectionKey)}>Delete</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
