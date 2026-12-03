import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import type { DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";

/**
 * What a card's answer is, and how it is shown: a sentence, an unordered list, or steps in order.
 * Either side of a card can be shown first, so for a list the prompt is the list's name
 * ("justifications for pest control") and the answer is the list.
 *
 * Stored as Mixed, so Mongoose checks nothing inside it. `parseCardAnswer` (studyCardSchema.ts) is
 * the one gate, and every writer must pass an answer through it.
 */
export type CardAnswer =
  | { format: "text"; text: string }
  | { format: "points"; points: string[] }
  | { format: "steps"; steps: string[] };

/** A rectangle in fractions (0 to 1) of the original picture, so it survives resizing. */
export type CardImageCrop = { x: number; y: number; width: number; height: number };

/** The picture is stored untouched, and the crop only says which part of it to show. */
export type CardImage = { imageKey: string; crop: CardImageCrop | null };

/**
 * One flash card. It stays in the deck it was made in: `deckKey` never changes after insert, because
 * review logs denormalize it. It belongs to exactly one section of that deck, and may move to
 * another section of the same deck (reviews do not denormalize the section, so a move loses nothing).
 * A card is never "waiting for a picture": one with an image is created with it.
 *
 * `deckKey` is kept beside `sectionKey` on purpose: reviews and `submitReview` depend on it, and
 * `getByDeck` is one query. The invariant, checked by `save`, is that the section's deck is this deck.
 *
 * Nothing here names a person. Who studied the card lives in `reviewLogs`.
 */
export type StudyCardDoc = CreatedUpdated & {
  cardKey: string;
  deckKey: string;
  sectionKey: string;
  /** Position within the section. Gaps are fine: only the order matters. */
  sortOrder: number;
  prompt: string;
  answer: CardAnswer;
  /** Empty string when there is none. */
  note: string;
  tags: string[];
  image: CardImage | null;
};

/** What the client sends to save a card. The key is minted client-side when the card is first made. */
export type SaveStudyCardParams = Omit<StudyCardDoc, keyof CreatedUpdated>;

/**
 * What a card save returns: the card as stored, and what the save deleted. The only thing it can
 * delete is the card's old picture, when the save replaced or removed it and no other card shows it.
 * It has the shape of a `DeletionResult` on purpose, so the picture slice drops that picture through
 * the same matcher a card delete uses, with no new wiring.
 */
export type SaveStudyCardResult = DeletionResult & { card: StudyCardDoc };

/**
 * How many cards one section holds, for the deck and section lists. A section with no cards has no
 * row, so a missing count means 0. `deckKey` is carried so a deck's total is a sum over its rows.
 */
export type SectionCardCount = {
  deckKey: string;
  sectionKey: string;
  cardCount: number;
};

/** The complete list of a section's card keys in their new order (see `findReorderProblem`). */
export type ReorderStudyCardsParams = {
  sectionKey: string;
  cardKeys: string[];
};
