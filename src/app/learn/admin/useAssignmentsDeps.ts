import { useUsers } from "@/app/auth/_hooks/useUsers";
import { useEmployee } from "@/app/realGreen/employee/useEmployee";
import { useDeckAssignments } from "@/app/studyDecks/deckAssignments/useDeckAssignments";

/**
 * Loads what the assignment and progress screens share: every user, every employee (a learner is a
 * user joined to an employee) and every assignment. Called only from the workspace component, inside
 * the `deckAssignments.read`, `users.read` and `employees.read` gates, and not from `layout.tsx`, so
 * a manager without one of those rights is never sent a request that would be refused. The decks
 * are loaded by the layout.
 */
export function useAssignmentsDeps() {
  useUsers();
  useEmployee({ autoLoad: true });
  useDeckAssignments();
}
