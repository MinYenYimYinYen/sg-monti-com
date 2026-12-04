import type { ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import type { StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * A card as the studying user receives it. It leaves out the section, the deck, the tags and the
 * position: a learner never sees sections, and the position is the order of the list it comes in
 * (section order, then card order within the section).
 */
export type MyCard = Pick<StudyCardDoc, "cardKey" | "prompt" | "answer" | "note" | "image">;

/** Why a card is in the queue, which the study screen shows beside the counts. */
export type StudyCardKind = "learning" | "review" | "new" | "learnAhead";

/** All the queue logic needs of a card. The study screen passes whole cards, and the deck list bare keys. */
export type StudyCardKey = Pick<MyCard, "cardKey">;

/**
 * What can be studied at one instant, in each group's own order. `learning` and `reviews` are due
 * now (oldest due first), `newCards` are the unseen cards left of today's allowance, and
 * `learnAhead` are learning cards due within the learn-ahead window, shown only when nothing else
 * is available. `heldBackNewCards` is how many unseen cards today's limit kept out, so the screen can
 * say so instead of seeming to run dry.
 */
export type StudyQueue<TCard extends StudyCardKey = MyCard> = {
  learning: TCard[];
  reviews: TCard[];
  newCards: TCard[];
  learnAhead: TCard[];
  heldBackNewCards: number;
  /** Reviews already due that today's review limit kept out. */
  heldBackReviews: number;
};

/**
 * What "Study more" has added to one assignment today, for this session only (it is never stored,
 * so a reload shows the limit as reached again). `extraNewCards` raises today's new-card allowance.
 * `pulledAhead` holds review cards the learner chose to study early, each with the `lastReviewedAt`
 * it had when pulled: a card stays pulled only while that still matches, so answering it ends it,
 * and the rule does not depend on a clock.
 */
export type StudyMoreState = {
  /** The local day (`yyyy-MM-dd`) the extra allowance was added on. It lapses at midnight. */
  day: string;
  extraNewCards: number;
  pulledAhead: Record<string, string>;
};

/** One "Study more" press, ready for the slice: the plan already worked out into plain data. */
export type StudyMoreUpdate = StudyMoreState & { assignmentKey: string };

/** What "Study more" will do: let more new cards in, or pull the soonest review cards forward. */
export type StudyMorePlan = { kind: "newCards"; count: number } | { kind: "workAhead"; cardKeys: string[] };

/** The card to show next, and why it was chosen. */
export type NextStudyCard<TCard extends StudyCardKey = MyCard> = {
  card: TCard;
  kind: StudyCardKind;
};

/**
 * What the deck list needs of one assignment to work out where the learner stands: the keys of the
 * deck's cards (no content, so it stays light) and all of the caller's answers on it, oldest first.
 */
export type MyDeckProgress = {
  assignmentKey: string;
  cardKeys: string[];
  reviews: MyReview[];
};

/**
 * Where one learner stands on one assignment, at the frozen clock's instant, for the deck list.
 * Derived in the browser from `MyDeckProgress` with the same rules the study screen uses, so the
 * counts here are the cards it will serve.
 *
 * `notStarted`, `learning` and `learned` split the whole deck (a lapsed card counts as learning
 * again). The `today` counts are the queue's: `todayLearning` includes learning cards in the
 * learn-ahead window, because the study screen serves them when nothing else is due.
 */
export type DeckStanding = {
  assignmentKey: string;
  totalCards: number;
  notStarted: number;
  learning: number;
  learned: number;
  todayNew: number;
  todayLearning: number;
  todayReview: number;
  /** Unseen cards today's new-card limit kept out. */
  heldBackNewCards: number;
  /** Due reviews today's review limit kept out. */
  heldBackReviews: number;
  canStudyNow: boolean;
  /** When a card not available now will become available, or null when none is waiting. */
  nextAvailableAt: string | null;
  nextAvailableInMinutes: number | null;
  /** New cards a day needed to finish by the goal date, or null with no goal date, nothing unseen, or a goal in the past. */
  neededPace: number | null;
};

/**
 * One of the caller's own answers on an assignment. It leaves out who and which deck, because the
 * reviews are always asked for by assignment and the assignment is the caller's.
 */
export type MyReview = Pick<ReviewLogDoc, "reviewKey" | "cardKey" | "outcome" | "reviewedAt">;

/**
 * A deck as the studying user sees it: their own assignment joined with the deck. It carries the
 * assignment's key because progress belongs to the assignment, not to the user or the deck. It
 * leaves out who assigned it, which a student has no use for.
 *
 * A domain read model, not a screen: it lives in `studySession`, the lowest module that holds
 * everything it joins (see the nesting rule in src/app/agTest/planning/01_dataRequirements.md).
 */
export type MyDeckAssignment = {
  assignmentKey: string;
  deckKey: string;
  title: string;
  description: string;
  /** A calendar day, `yyyy-MM-dd`, or null when the manager set none. */
  goalDate: string | null;
};
