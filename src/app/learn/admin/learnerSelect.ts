import { createSelector } from "@reduxjs/toolkit";
import { authSelect } from "@/app/auth/authSelect";
import { employeeSelect } from "@/app/realGreen/employee/employeeSelect";
import { deckAssignmentSelect } from "@/app/studyDecks/deckAssignments/deckAssignmentSelect";
import { joinLearners } from "@/app/learn/admin/_lib/joinLearners";

/**
 * Screen-shaped: the people a manager can assign decks to. Users joined to employees on
 * `employeeId === saId`. Inactive employees only show while they still have an assignment.
 */
const selectLearners = createSelector(
  [authSelect.users, employeeSelect.employees, deckAssignmentSelect.docsByUserName],
  (users, employees, assignmentsByUserName) =>
    joinLearners({ users, employees, keepUserNames: new Set(assignmentsByUserName.keys()) }),
);

const selectLearnerByUserName = createSelector(
  [selectLearners],
  (learners) => new Map(learners.map((learner) => [learner.user.userName, learner] as const)),
);

export const learnerSelect = {
  learners: selectLearners,
  learnerByUserName: selectLearnerByUserName,
};
