"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { Badge } from "@/style/components/badge";
import { Input } from "@/style/components/input";
import { cn } from "@/style/utils";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { learnerSelect } from "@/app/learn/admin/learnerSelect";
import { describeLearnerName, matchesLearnerSearch } from "@/app/learn/admin/_lib/assignmentScreenLogic";

/**
 * The people a deck can be assigned to, each with how many decks they have, and a search box. Only
 * what the manager is looking at stays local (the search text). Inactive employees appear only
 * while they still hold an assignment, so one can still be removed.
 */
export function LearnerList({
  selectedUserName,
  onSelectAction,
}: {
  selectedUserName: string | null;
  onSelectAction: (userName: string) => void;
}) {
  const learners = useSelector(learnerSelect.learners);
  const assignmentsByUserName = useSelector(deckAssignmentSelect.docsByUserName);
  const [search, setSearch] = useState("");

  const shownLearners = learners.filter((learner) => matchesLearnerSearch({ user: learner.user, search }));

  return (
    <section className="flex flex-col gap-3">
      <h1 className="text-2xl font-bold">Learners</h1>
      <Input
        value={search}
        placeholder="Search by name or login"
        aria-label="Search learners"
        onChange={(event) => setSearch(event.target.value)}
      />

      {learners.length === 0 && (
        <p className="text-sm text-muted-foreground">
          No one to assign yet. A learner is a user whose employee id matches an employee record.
        </p>
      )}
      {learners.length > 0 && shownLearners.length === 0 && (
        <p className="text-sm text-muted-foreground">No one matches that search.</p>
      )}

      <ul className="flex flex-col gap-2">
        {shownLearners.map(({ user, employee }) => {
          const deckCount = (assignmentsByUserName.get(user.userName) ?? []).length;
          const isSelected = user.userName === selectedUserName;
          return (
            <li key={user.userName}>
              <button
                type="button"
                aria-pressed={isSelected}
                className={cn(
                  "flex w-full items-center justify-between gap-3 rounded-md border bg-card p-3 text-left",
                  isSelected ? "border-primary bg-primary/10" : "border-border",
                )}
                onClick={() => onSelectAction(user.userName)}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{describeLearnerName(user)}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {user.userName}
                    {!employee.active && " (no longer active)"}
                  </span>
                </span>
                {deckCount > 0 && (
                  <Badge variant="accent" intensity="soft">
                    {deckCount === 1 ? "1 deck" : `${deckCount} decks`}
                  </Badge>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
