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
import { storedPdfSelect } from "@/app/storedPDF/storedPdfSelect";
import { useStoredPdfRemoval } from "@/app/storedPDF/useStoredPdfRemoval";

function listAffected(affected: DeletionAffected[]): string {
  return affected.map((one) => `${one.count} ${one.label}`).join(" and ");
}

/**
 * Confirms deleting one PDF, with all of its pages. It warns in proportion to what the server says
 * the delete would affect. Mount once; it opens when a removal has started.
 */
export function StoredPdfRemoveDialog() {
  const review = useSelector(storedPdfSelect.removalReview);
  const docByKey = useSelector(storedPdfSelect.docByKey);
  const { cancelRemoval, confirmRemoval } = useStoredPdfRemoval();

  const assessment = review?.assessment ?? null;
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];
  const fileName = review === null ? "" : (docByKey.get(review.pdfKey)?.fileName ?? "this PDF");

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isBlocked ? "This PDF is in use" : `Delete ${fileName}?`}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2">
              {assessment === null && <p>Checking what uses this PDF...</p>}
              {assessment !== null && isBlocked && (
                <p>It is used by {listAffected(assessment.blockers)}. Remove it from them first, then delete it.</p>
              )}
              {assessment !== null && !isBlocked && (
                <p>
                  {cascades.length > 0
                    ? `This also deletes ${listAffected(cascades)}. `
                    : "Nothing else uses it. "}
                  Every stored page is deleted. It cannot be undone.
                </p>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
          {assessment !== null && !isBlocked && review !== null && (
            <AlertDialogAction onClick={() => void confirmRemoval(review.pdfKey)}>Delete</AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
