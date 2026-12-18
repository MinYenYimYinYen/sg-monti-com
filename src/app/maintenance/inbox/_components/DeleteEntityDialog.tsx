"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { TriangleAlert } from "lucide-react";
import { useEquipmentDeletion } from "@/app/equipment/deletion/useEquipmentDeletion";
import {
  confirmationWord,
  describeAffected,
  entityNoun,
  isDeleteConfirmed,
} from "@/app/maintenance/inbox/_lib/deleteConfirmLogic";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import type { DeletionReview } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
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
import { buttonVariants } from "@/style/components/button";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";

/**
 * Confirms deleting one equipment record (class, part, equipment, request or issue). Deleting is for
 * errant entries, not the normal workflow, so the dialog says so, names everything that goes with
 * the record, refuses outright while history still points at it, and keeps Delete disabled until
 * Kevin types the record's name (or DELETE). Mount once; it opens when a removal has started.
 */
export function DeleteEntityDialog() {
  const review = useSelector(inboxWorkspaceSelect.deletionReview);
  const { cancelRemoval } = useEquipmentDeletion();

  return (
    <AlertDialog open={review !== null} onOpenChange={(open) => !open && cancelRemoval()}>
      <AlertDialogContent>
        {/* Keyed so what was typed for one record never carries over to the next. */}
        {review && <DeleteBody key={`${review.entity}:${review.key}`} review={review} />}
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteBody({ review }: { review: DeletionReview }) {
  const { confirmRemoval } = useEquipmentDeletion();
  const [typed, setTyped] = useState("");

  const { entity, key, label, assessment } = review;
  const noun = entityNoun(entity);
  const word = confirmationWord({ entity, label });
  const isBlocked = assessment !== null && assessment.blockers.length > 0;
  const cascades = assessment?.cascades ?? [];
  const canDelete = assessment !== null && !isBlocked && isDeleteConfirmed({ typed, word });

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>
          {isBlocked ? `This ${noun} cannot be deleted` : `Delete ${noun}: ${label}?`}
        </AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="flex flex-col gap-3 text-left">
            {assessment === null && <p>Checking what depends on it...</p>}
            {assessment !== null && isBlocked && (
              <p>
                It is still used by {describeAffected(assessment.blockers)}. Retire it instead, or delete those
                first.
              </p>
            )}
            {assessment !== null && !isBlocked && (
              <>
                <div className="flex gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-foreground">
                  <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
                  <div className="flex flex-col gap-1">
                    <p className="font-semibold">This permanently deletes it and cannot be undone.</p>
                    <p>
                      Deleting is for entries made by mistake. If this {noun} is simply no longer used, retire it
                      instead and keep its history.
                    </p>
                    {cascades.length > 0 && (
                      <p className="font-medium">
                        It also deletes {describeAffected(cascades)}
                        {entity === "maintenanceRequest" ? ", with the work recorded on them" : ""}.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Label htmlFor="delete-confirm">
                    Type <span className="font-mono font-semibold">{word}</span> to confirm
                  </Label>
                  <Input
                    id="delete-confirm"
                    value={typed}
                    autoComplete="off"
                    onChange={(event) => setTyped(event.target.value)}
                  />
                </div>
              </>
            )}
          </div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>{isBlocked ? "Close" : "Cancel"}</AlertDialogCancel>
        {assessment !== null && !isBlocked && (
          <AlertDialogAction
            disabled={!canDelete}
            className={buttonVariants({ variant: "destructive", intensity: "solid" })}
            onClick={() => confirmRemoval({ entity, key })}
          >
            Delete permanently
          </AlertDialogAction>
        )}
      </AlertDialogFooter>
    </>
  );
}
