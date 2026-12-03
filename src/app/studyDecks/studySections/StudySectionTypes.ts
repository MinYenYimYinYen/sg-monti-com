import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";

/**
 * A named, ordered group of cards inside a deck: a chapter of a book, or a skill in a job
 * description. Every card belongs to exactly one section, so a manager who does not want sections
 * keeps everything in one. A learner never sees the section concept.
 *
 * `sectionKey` is an opaque UUID and `title` is a plain editable field, so renaming a section never
 * changes who points at it. A section stays in its deck: `deckKey` is written on insert only.
 *
 * Structure, not authored content, so it carries no author. It is deleted with its deck, and its
 * cards are deleted with it.
 */
export type StudySectionDoc = CreatedUpdated & {
  sectionKey: string;
  deckKey: string;
  title: string;
  /** Position within the deck. Gaps are fine: only the order matters. */
  sortOrder: number;
};

/** What the client sends to save a section. The key is minted client-side when the section is first made. */
export type SaveStudySectionParams = Omit<StudySectionDoc, keyof CreatedUpdated>;

/** The complete list of a deck's section keys in their new order (see `findReorderProblem`). */
export type ReorderStudySectionsParams = {
  deckKey: string;
  sectionKeys: string[];
};
