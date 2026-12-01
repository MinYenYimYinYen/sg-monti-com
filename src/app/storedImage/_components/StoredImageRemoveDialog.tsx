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
import type { DeletionAffected } from "@/lib/relationalDelete/relationalDeleteTypes";
import { storedImageSelect } from "@/app/storedImage/storedImageSelect";
import { useStoredImageRemoval } from "@/app/storedImage/useStoredImageRemoval";

function listAffected(affected: DeletionAffected[]): string {
  return affected.map((one) => `${one.count} ${one.label}`).join(" and ");
}

/**
 * Confirms deleting one picture. It warns in proportion to what the server says the delete would
 * affect: a picture that is in use cannot be deleted at all, and one with dependents says what goes
 * with it. Mount once; it opens when a removal has started.
 */
export function StoredImageRemoveDialog() {
  const review = useSelector(storedImageSelect.removalReview);
  const { cancelRemoval, confirmRemoval } = useStoredImageRemoval();

  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isBlocked ? "This picture is in use" : "Delete this picture?"}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking what uses this picture...</p>}
              {assessment !== null && isBlocked && (
                <p>
                  It is used by {listAffected(assessment.blockers)}. Remove it from them first, then delete it.
                </p>
              )}
              {assessment !== null && !isBlocked && (
                <p>
                  {cascades.length > 0
                    ? `This also deletes ${listAffected(cascades)}. `
                    : "Nothing else uses it. "}
                  It cannot be undone.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
          {assessment !== null && !isBlocked && review !== null && (
            <AlertDialogAction onClick={() => confirmRemoval(review.imageKey)}>Delete</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
