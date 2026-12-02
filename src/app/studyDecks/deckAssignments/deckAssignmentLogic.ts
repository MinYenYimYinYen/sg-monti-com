import type { DeckAssignmentDoc, SaveDeckAssignmentParams } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * True when saving `incoming` would change nothing that is stored. Only the goal date can change
 * on an existing assignment. The save op skips the write in that case so `updatedAt` only moves
 * when the content did.
 */
export function isSameAssignmentContent({
  stored,
  incoming,
}: {
  stored: Pick<DeckAssignmentDoc, "goalDate">;
  incoming: Pick<SaveDeckAssignmentParams, "goalDate">;
}): boolean {
  return stored.goalDate === incoming.goalDate;
}

export type DuplicateJudgment = { ok: true; keysToReplace: string[] } | { ok: false; message: string };

/**
 * Decides what a new assignment does about live assignments the same user already has of the same
 * deck (`duplicateKeys`, which never includes the new key). One live assignment per user and deck:
 * a new one is allowed only when it names the existing one as the one it replaces. The caller is
 * told which keys to delete first.
 *
 * A `replacesAssignmentKey` that matches nothing is fine: the old assignment may have been removed
 * since the manager chose to replace it, and there is nothing left to delete.
 */
export function judgeDuplicateAssignments({
  duplicateKeys,
  replacesAssignmentKey,
  userName,
}: {
  duplicateKeys: string[];
  replacesAssignmentKey: string | null;
  userName: string;
}): DuplicateJudgment {
  if (duplicateKeys.length === 0) return { ok: true, keysToReplace: [] };

  const replacesAll = replacesAssignmentKey !== null && duplicateKeys.every((key) => key === replacesAssignmentKey);
  if (replacesAll) return { ok: true, keysToReplace: duplicateKeys };

  return {
    ok: false,
    message: `${userName} already has this deck assigned. Replace that assignment to start fresh, which deletes their progress on it.`,
  };
}
