import type {
  CardAnswer,
  CardImage,
  SaveStudyCardParams,
  SectionCardCount,
  StudyCardDoc,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * The key of the picture a save takes off the card, or null. It is the stored card's picture when
 * the incoming one is another picture or none. A card that is new, had no picture, or keeps the same
 * picture (a crop change alone) frees nothing. Whether anything else still shows the picture is not
 * decided here: the delete engine refuses to delete a picture a card shows.
 */
export function findReplacedImageKey({
  stored,
  incoming,
}: {
  stored: Pick<StudyCardDoc, "image"> | null;
  incoming: Pick<SaveStudyCardParams, "image">;
}): string | null {
  const storedImageKey = stored?.image?.imageKey ?? null;
  if (storedImageKey === null) return null;
  return storedImageKey === (incoming.image?.imageKey ?? null) ? null : storedImageKey;
}

/** Each section's card count by `sectionKey`. A section with no cards is absent: read it with `?? 0`. */
export function cardCountBySectionKey(sectionCardCounts: SectionCardCount[]): Map<string, number> {
  return new Map(sectionCardCounts.map((sectionCount) => [sectionCount.sectionKey, sectionCount.cardCount] as const));
}

/** Each deck's card count by `deckKey`, the sum of its sections. A deck with no cards is absent: read it with `?? 0`. */
export function cardCountByDeckKey(sectionCardCounts: SectionCardCount[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sectionCount of sectionCardCounts) {
    totals.set(sectionCount.deckKey, (totals.get(sectionCount.deckKey) ?? 0) + sectionCount.cardCount);
  }
  return totals;
}

function sameList(first: string[], second: string[]): boolean {
  return first.length === second.length && first.every((entry, index) => entry === second[index]);
}

/**
 * True when two answers hold the same format and content. Compared field by field, not through JSON
 * text: the answer is stored as Mixed, and two writers could produce the same content with the keys
 * in a different order. The card editor uses it too, to tell whether an edit changed the answer.
 */
export function isSameCardAnswer(first: CardAnswer, second: CardAnswer): boolean {
  switch (first.format) {
    case "text":
      return second.format === "text" && first.text === second.text;
    case "points":
      return second.format === "points" && sameList(first.points, second.points);
    case "steps":
      return second.format === "steps" && sameList(first.steps, second.steps);
  }
}

/**
 * True when two card pictures are the same picture with the same crop (or both none). The card
 * editor uses it for its dirty check, so it agrees with the server's "unchanged save" check.
 */
export function isSameCardImage(first: CardImage | null, second: CardImage | null): boolean {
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
    isSameCardAnswer(stored.answer, incoming.answer) &&
    isSameCardImage(stored.image, incoming.image)
  );
}
