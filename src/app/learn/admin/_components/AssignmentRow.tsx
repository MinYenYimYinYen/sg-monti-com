"use client";

import { useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/style/components/button";
import { DatePicker } from "@/components/DatePicker";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import { useDeckAssignmentActions } from "@/app/studyDecks/deckAssignments/useDeckAssignmentActions";
import { useDeckAssignmentRemoval } from "@/app/studyDecks/deckAssignments/useDeckAssignmentRemoval";
import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";
import {
  describeGoalDate,
  isGoalDateInPast,
  parseGoalDateInput,
} from "@/app/learn/admin/_lib/assignmentScreenLogic";

/**
 * One deck a learner has: its title, an editable goal date, and the controls on it. The goal date
 * starts from the assignment and is not synced afterwards, so mount it with a key that includes the
 * stored goal date (a save then starts the field fresh). "Start fresh" replaces the assignment with
 * a new one and deletes the old progress, so it asks first through the removal dialog. Every
 * control is disabled, not hidden, when its capability is missing.
 */
export function AssignmentRow({
  assignment,
  deckTitle,
  canWrite,
  canDelete,
}: {
  assignment: DeckAssignmentDoc;
  deckTitle: string;
  canWrite: boolean;
  canDelete: boolean;
}) {
  const { saveAssignment } = useDeckAssignmentActions();
  const { startRemoval } = useDeckAssignmentRemoval();
  const [goalDate, setGoalDate] = useState<string | null>(assignment.goalDate);

  const today = dateStrings.today();
  const hasChanged = goalDate !== assignment.goalDate;

  function saveGoalDate() {
    saveAssignment({
      assignmentKey: assignment.assignmentKey,
      userName: assignment.userName,
      deckKey: assignment.deckKey,
      goalDate,
      replacesAssignmentKey: null,
    });
  }

  function startFresh() {
    startRemoval({
      assignmentKey: assignment.assignmentKey,
      replacement: {
        // Minted here, when the manager starts it, so a repeat of the same confirm carries one key.
        assignmentKey: crypto.randomUUID(),
        userName: assignment.userName,
        deckKey: assignment.deckKey,
        goalDate,
      },
    });
  }

  return (
    <li className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="truncate font-medium">{deckTitle}</span>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="primary"
            intensity="ghost"
            disabled={!canWrite || !canDelete}
            title="Replace this assignment with a new one. The learner's progress on it is deleted."
            onClick={startFresh}
          >
            <RotateCcw />
            Start fresh
          </Button>
          <Button
            size="icon"
            variant="destructive"
            intensity="ghost"
            aria-label={`Unassign ${deckTitle}`}
            disabled={!canDelete}
            onClick={() => startRemoval({ assignmentKey: assignment.assignmentKey, replacement: null })}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">Finish by</span>
        <DatePicker
          size="sm"
          className="w-36"
          value={goalDate ?? ""}
          onChange={(value) => {
            const parsed = parseGoalDateInput(value);
            if (parsed !== undefined) setGoalDate(parsed);
          }}
        />
        <Button size="sm" disabled={!canWrite || !hasChanged} onClick={saveGoalDate}>
          Save date
        </Button>
        {goalDate !== null && (
          <span className={isGoalDateInPast({ goalDate, today }) ? "text-destructive" : "text-muted-foreground"}>
            {describeGoalDate({ goalDate, today })}
          </span>
        )}
      </div>
    </li>
  );
}
