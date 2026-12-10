import { useAppDispatch } from "@/lib/hooks/redux";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";
import type { ResolveComplaintParams } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * Only the action that resolves one learner's complaint on a card, with no load. A card row uses it,
 * because the row already holds the card and must not trigger the `studyCards.delete` read that
 * `useStudyCardComplaints` makes (a user who can only read cards would be refused). Resolving needs
 * `studyCards.write`: the caller disables its control without it.
 *
 * `force` because a manager asked for it and a failed one must be able to run again; the server
 * refuses one that is already resolved, and the thunk has already toasted why. Resolves with the
 * request's outcome, so a caller that also keeps a list can reload it after a refusal.
 */
export function useResolveStudyCardComplaint() {
  const dispatch = useAppDispatch();

  async function resolveComplaint(params: ResolveComplaintParams) {
    const result = await dispatch(
      studyCardActions.resolveStudyCardComplaint({ params, config: { force: true, loadingMsg: "Resolving..." } }),
    );
    return result.meta.requestStatus;
  }

  return { resolveComplaint };
}