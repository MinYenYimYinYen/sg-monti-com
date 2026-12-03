import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { NewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import type { MyDeckAssignment, MyReview } from "@/app/studyDecks/studySession/StudySessionTypes";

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
}
