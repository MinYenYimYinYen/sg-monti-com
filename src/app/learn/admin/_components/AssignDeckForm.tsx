"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Plus } from "lucide-react";
import { Button } from "@/style/components/button";
import { Label } from "@/style/components/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/style/components/select";
import { DatePicker } from "@/components/DatePicker";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import { studyDeckSelect } from "@/app/studyDecks/studyDeckSelect";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { useDeckAssignmentActions } from "@/app/studyDecks/deckAssignments/useDeckAssignmentActions";
import {
  decksAvailableToAssign,
  isGoalDateInPast,
  parseGoalDateInput,
} from "@/app/learn/admin/_lib/assignmentScreenLogic";

/**
 * Assigns one of the decks a learner does not have yet. A deck they already have is not listed:
 * it is restarted from its own row instead. Mount it with a key per learner so the fields start
 * fresh for each. The assignment's key is minted when the button is pressed, because a finished
 * assignment takes its deck out of this list, and a key must never be reused for another deck.
 */
export function AssignDeckForm({ userName, canWrite }: { userName: string; canWrite: boolean }) {
  const decks = useSelector(studyDeckSelect.docsByTitle);
  const assignmentsByUserName = useSelector(deckAssignmentSelect.docsByUserName);
  const { saveAssignment } = useDeckAssignmentActions();
  const [chosenDeckKey, setChosenDeckKey] = useState("");
  const [goalDate, setGoalDate] = useState<string | null>(null);

  const availableDecks = decksAvailableToAssign({
    decks,
    learnerAssignments: assignmentsByUserName.get(userName) ?? [],
  });
  // A deck that was just assigned leaves the list, which must not leave a stale choice behind.
  const deckKey = availableDecks.some((deck) => deck.deckKey === chosenDeckKey) ? chosenDeckKey : "";
  const today = dateStrings.today();

  function assign() {
    if (deckKey === "") return;
    saveAssignment({
      assignmentKey: crypto.randomUUID(),
      userName,
      deckKey,
      goalDate,
      replacesAssignmentKey: null,
    });
    setChosenDeckKey("");
    setGoalDate(null);
  }

  if (decks.length === 0) {
    return <p className="text-sm text-muted-foreground">There are no decks yet. Make one on the Decks tab.</p>;
  }
  if (availableDecks.length === 0) {
    return <p className="text-sm text-muted-foreground">This learner has every deck.</p>;
  }

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-md border border-border bg-card p-3">
      <div className="flex flex-col gap-1.5">
        <Label>Deck</Label>
        <Select value={deckKey} onValueChange={setChosenDeckKey}>
          <SelectTrigger className="min-w-56">
            <SelectValue placeholder="Choose a deck" />
          </SelectTrigger>
          <SelectContent>
            {availableDecks.map((deck) => (
              <SelectItem key={deck.deckKey} value={deck.deckKey}>
                {deck.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label>Finish by (optional)</Label>
        <DatePicker
          className="w-40"
          value={goalDate ?? ""}
          onChange={(value) => {
            const parsed = parseGoalDateInput(value);
            if (parsed !== undefined) setGoalDate(parsed);
          }}
        />
      </div>

      <Button disabled={!canWrite || deckKey === ""} onClick={assign}>
        <Plus />
        Assign
      </Button>

      {isGoalDateInPast({ goalDate, today }) && (
        <p className="w-full text-sm text-destructive">That date has already passed.</p>
      )}
    </div>
  );
}
