import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type {
  ReorderStudyCardsParams,
  ResolveComplaintParams,
  SaveStudyCardParams,
  SaveStudyCardResult,
  SectionCardCount,
  StudyCardDoc,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

export interface StudyCardContract extends ApiContract {
  /**
   * Every card of these decks, in deck order then `sortOrder`. `sortOrder` counts within a section,
   * so the screen groups by `sectionKey` and orders the sections itself. This is the author's view:
   * a learner reads cards through `studySession`.
   */
  getByDeck: {
    params: { deckKeys: string[] };
    result: DataResponse<StudyCardDoc[]>;
  };
  /**
   * How many cards each section holds, across every deck, in one query. It is for the deck and
   * section lists, which show a count without loading the cards. A section with no cards has no
   * row. It is a snapshot: the screen lets it go stale while a deck is edited.
   */
  getCounts: {
    params: Record<string, never>;
    result: DataResponse<SectionCardCount[]>;
  };
  /**
   * Upsert on `cardKey`. A save whose content matches what is stored writes nothing and leaves
   * `updatedAt` alone. The section must exist and be in the card's own deck, a picture must exist,
   * and a card stays in the deck it was made in: a different `deckKey` on an existing card is
   * refused. A different `sectionKey` on an existing card moves it to that section of its deck.
   * A save that replaces or removes the card's picture deletes the old one when no other card shows
   * it, through the delete engine, and says so in `removed` (empty otherwise).
   */
  save: {
    params: SaveStudyCardParams;
    result: DataResponse<SaveStudyCardResult>;
  };
  /**
   * Puts a section's cards in a new order. `cardKeys` must be exactly the section's stored cards,
   * each once, or it is refused (the screen's list is out of date). Returns the section's cards in
   * their new order.
   */
  reorder: {
    params: ReorderStudyCardsParams;
    result: DataResponse<StudyCardDoc[]>;
  };
  /**
   * Every card with at least one unresolved learner complaint, whole, so a manager can read the
   * card beside what was said about it. Resolved complaints on those cards come back too: filter
   * with `openComplaintsOf`. Gated by `studyCards.delete`, which is the manager's permission to act
   * on a card that does not make sense (it is the same trust level as removing it). Learners file
   * complaints through `studySession`, never here.
   */
  getComplaints: {
    params: Record<string, never>;
    result: DataResponse<StudyCardDoc[]>;
  };
  /**
   * Marks one learner's open complaint on a card resolved, stamping who and when from the session.
   * Returns the card as it now is. Refused if that learner has no open complaint on it (someone
   * else resolved it first), so the screen's list is out of date. Gated by `studyCards.write`:
   * resolving usually follows editing the card.
   */
  resolveComplaint: {
    params: ResolveComplaintParams;
    result: DataResponse<StudyCardDoc>;
  };
  /** What deleting a card would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: { cardKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a card, and its picture if no other card shows it. It assesses again first, so a
   * warning that has gone stale cannot let a delete through. The result lists every key removed
   * (cards and pictures), for the slices.
   */
  remove: {
    params: { cardKey: string };
    result: DataResponse<DeletionResult>;
  };
}
