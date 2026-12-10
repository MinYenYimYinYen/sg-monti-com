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
 * A learner's report that a card does not make sense, kept inside the card it is about. It stores
 * `saId`, not `userName`: a report is still useful to the team after the learner's login is deleted,
 * and it goes with its card, so `deleteUserReferences` has nothing to do.
 *
 * There is no key of its own. A learner has at most one open complaint per card (the server refuses
 * a second until a manager resolves the first), so `{ cardKey, complainedBySaId }` finds it. A
 * complaint is open while `resolvedAt` is absent: use `isComplaintOpen`. Both times are ISO instants
 * stamped by the server.
 */
export type UserComplaint = {
  complainedBySaId: string;
  issue: string;
  createdAt: string;
  resolvedBySaId?: string;
  resolvedAt?: string;
};

/**
 * One flash card. It stays in the deck it was made in: `deckKey` never changes after insert, because
 * review logs denormalize it. It belongs to exactly one section of that deck, and may move to
 * another section of the same deck (reviews do not denormalize the section, so a move loses nothing).
 * A card is never "waiting for a picture": one with an image is created with it.
 *
 * `deckKey` is kept beside `sectionKey` on purpose: reviews and `submitReview` depend on it, and
 * `getByDeck` is one query. The invariant, checked by `save`, is that the section's deck is this deck.
 *
 * Nothing here names a person except `userComplaints`, which carries `saId`s. Who studied the card
 * lives in `reviewLogs`.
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
  /**
   * Optional because a card stored before complaints existed has none (`.lean()` skips schema
   * defaults): read it with `?? []`. Only the complaint ops write it. A card save never does.
   */
  userComplaints?: UserComplaint[];
};

/**
 * What the client sends to save a card. The key is minted client-side when the card is first made.
 * It leaves out `userComplaints` on purpose: saving a card's content never touches its complaints.
 */
export type SaveStudyCardParams = Omit<StudyCardDoc, keyof CreatedUpdated | "userComplaints">;

/** Which learner's open complaint on which card a manager is resolving. */
export type ResolveComplaintParams = { cardKey: string; complainedBySaId: string };

/**
 * What a learner sends to report a card. The learner is the caller, taken from the session, and the
 * card must be in the deck of the assignment, so neither a person nor a time is accepted here.
 */
export type SubmitCardComplaintParams = { assignmentKey: string; cardKey: string; issue: string };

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
