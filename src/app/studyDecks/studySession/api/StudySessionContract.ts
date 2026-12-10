import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { NewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import type { SubmitCardComplaintParams } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import type {
  MyCard,
  MyDeckAssignment,
  MyDeckProgress,
  MyReview,
} from "@/app/studyDecks/studySession/StudySessionTypes";

export interface StudySessionContract extends ApiContract {
  /**
   * The decks assigned to the caller. The caller comes from the session, never from the request,
   * so there is no way to ask for someone else's. Gated by `studySession.read`, which is the right
   * to use this op and not a right to anyone's data.
   */
  getMyAssignments: {
    params: Record<string, never>;
    result: DataResponse<MyDeckAssignment[]>;
  };
  /**
   * The cards of the deck on one assignment, already in the order a learner meets them (section
   * order, then card order), with no section data: a learner never sees sections, and does not hold
   * `studyCards.read`, which lists everyone's cards. Refused unless the assignment is the caller's.
   */
  getMyDeckCards: {
    params: { assignmentKey: string };
    result: DataResponse<MyCard[]>;
  };
  /**
   * What the deck list needs for every one of the caller's assignments at once: the keys of the
   * deck's cards (no content) and the caller's answers, oldest first. The browser derives the
   * standing and today's counts from them, because the day logic must run in the browser's local
   * time (see studyConfigConst.ts). It is the light alternative to loading every deck's cards.
   */
  getMyDeckProgress: {
    params: Record<string, never>;
    result: DataResponse<MyDeckProgress[]>;
  };
  /**
   * The caller's answers on one assignment, oldest first: the whole input the schedule is derived
   * from. Refused unless the assignment is the caller's.
   */
  getMyReviews: {
    params: { assignmentKey: string };
    result: DataResponse<MyReview[]>;
  };
  /**
   * Records the caller's answer to one card. The key is minted by the screen when the card is
   * shown, so a retry repeats it, and a repeat of the same answer changes nothing and returns the
   * stored row (an answer must never count twice). The same key with a different answer is
   * refused. The assignment must be the caller's, and the card must belong to its deck. The time
   * is stamped by the server.
   */
  submitReview: {
    params: NewReviewParams;
    result: DataResponse<MyReview>;
  };
  /**
   * Reports that a card does not make sense. The reporter is the caller, taken from the session, and
   * the time is stamped by the server. The assignment must be the caller's and the card must be in
   * its deck. A learner has one open complaint per card: a second is refused until a manager
   * resolves the first, and the refusal says so. A retry of a report that did land hits the same
   * refusal, which is harmless. The card, not the learner's own data, is what is written, and the
   * learner never reads it back (`MyCard` carries no complaints). Gated by `studySession.write`.
   */
  submitCardComplaint: {
    params: SubmitCardComplaintParams;
    result: DataResponse<{ cardKey: string }>;
  };
}
