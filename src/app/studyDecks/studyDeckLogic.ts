import type { SaveStudyDeckParams, StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";

/**
 * True when saving `incoming` would change nothing that is stored. The save op skips the write in
 * that case so `updatedAt` only moves when the content did.
 */
export function isSameDeckContent({
  stored,
  incoming,
}: {
  stored: Pick<StudyDeckDoc, "title" | "description" | "status">;
  incoming: SaveStudyDeckParams;
}): boolean {
  return (
    stored.title === incoming.title && stored.description === incoming.description && stored.status === incoming.status
  );
}
