import type {
  CardAnswer,
  CardImage,
  SaveStudyCardParams,
  StudyCardDoc,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

function sameList(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((entry, index) => entry === second[index]);
}

// Compared field by field, not through JSON text: the answer is stored as Mixed, and two writers
// could produce the same content with the keys in a different order.
function sameAnswer(first: CardAnswer, second: CardAnswer): boolean {
  switch (first.format) {
    case "text":
      return second.format === "text" && first.text === second.text;
    case "points":
      return second.format === "points" && sameList(first.points, second.points);
    case "steps":
      return second.format === "steps" && sameList(first.steps, second.steps);
  }
}

function sameImage(first: CardImage | null, second: CardImage | null): boolean {
  if (first === null || second === null) return first === second;
  if (first.imageKey !== second.imageKey) return false;
  if (first.crop === null || second.crop === null) return first.crop === second.crop;
  return (
    first.crop.x === second.crop.x &&
    first.crop.y === second.crop.y &&
    first.crop.width === second.crop.width &&
    first.crop.height === second.crop.height
  );
}

/**
 * True when saving `incoming` would change nothing that is stored. The save op skips the write in
 * that case so `updatedAt` only moves when the content did. `deckKey` is not compared: a card never
 * changes deck, and the op refuses a save that tries to. `sectionKey` is compared, because moving a
 * card to another section is a change that must be written.
 */
export function isSameCardContent({
  stored,
  incoming,
}: {
  stored: Pick<StudyCardDoc, "sectionKey" | "sortOrder" | "prompt" | "answer" | "note" | "tags" | "image">;
  incoming: SaveStudyCardParams;
}): boolean {
  return (
    stored.sectionKey === incoming.sectionKey &&
    stored.sortOrder === incoming.sortOrder &&
    stored.prompt === incoming.prompt &&
    stored.note === incoming.note &&
    sameList(stored.tags, incoming.tags) &&
    sameAnswer(stored.answer, incoming.answer) &&
    sameImage(stored.image, incoming.image)
  );
}
