import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_SESSION_STALE_MS } from "@/app/studyDecks/studySession/studySessionConst";
import { studySessionActions } from "@/app/studyDecks/studySession/studySessionSlice";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import type { NewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import type { SubmitCardComplaintParams } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { buildStudyMoreUpdate } from "@/app/studyDecks/studySession/studyMoreLogic";
import type { StudyMorePlan } from "@/app/studyDecks/studySession/StudySessionTypes";

/**
 * Loads the decks assigned to the signed-in user. Call it from a component inside the
 * `studySession.read` gate. Read the result with `useSelector(studySessionSelect.myAssignments)`.
 */
export function useStudySession() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studySessionActions.getMyAssignments({
        params: {},
        config: { loadingMsg: "Loading your decks...", staleTime: STUDY_SESSION_STALE_MS },
      }),
    );
  }, [dispatch]);
}

/**
 * Opens the deck list: loads the assignments and what the list needs to show where the learner stands
 * on each (`getMyDeckProgress`, light: card keys and answers, no card content), then starts the
 * queue's clock (`queueAsOf`) once both have arrived. Call it from the `/learn` page, inside the
 * `studySession.read` gate, and read the result with `studySessionSelect.deckStandings`, which is
 * empty until the clock has started.
 *
 * Both loads are fresh (`force`), because a stale history would count a card as due that was
 * already answered on another device, and a goal date may have been edited. `force` is also what
 * keeps the clock from sticking: without it a repeat of the same dispatch (the effect running twice
 * in development, or the list cached from a moment ago) is cancelled by the thunk condition, which
 * reads as "not fulfilled", and the clock would never start.
 *
 * If either load fails the clock stays stopped (the thunk has already toasted why). The clock is
 * shared with the study screen, which clears and restarts it when it opens a deck, so the list
 * always starts from a fresh instant.
 */
export function useOpenDeckList() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let isCancelled = false;
    dispatch(studySessionActions.queueClockCleared());

    async function open() {
      const [assignments, progress] = await Promise.all([
        dispatch(
          studySessionActions.getMyAssignments({
            params: {},
            config: { force: true, loadingMsg: "Loading your decks..." },
          }),
        ),
        dispatch(
          studySessionActions.getMyDeckProgress({
            params: {},
            config: { force: true, loadingMsg: "Loading your progress..." },
          }),
        ),
      ]);
      if (isCancelled) return;
      if (assignments.meta.requestStatus !== "fulfilled" || progress.meta.requestStatus !== "fulfilled") return;
      dispatch(studySessionActions.queueClockStarted(new Date().toISOString()));
    }

    void open();
    return () => {
      isCancelled = true;
    };
  }, [dispatch]);
}

/**
 * Opens one assignment for study: loads its cards and the caller's answers, then starts the queue's
 * clock (`queueAsOf`) once both have arrived. Call it from the study screen, inside the
 * `studySession.read` gate, and read the result with the `studySessionSelect` selectors
 * (`nextCard`, `studyQueue`, `nextAvailableAt`). They are null until the clock has started, so the
 * screen renders nothing for a deck until it is decided.
 *
 * All three loads are fresh (`force`), because a stale history would show a card as due that was
 * already answered on another device, a manager may have edited the cards, and the goal date the
 * schedule is capped by may have changed. `force` also keeps the clock from sticking: a repeat of
 * the same dispatch (the effect running twice in development, or a list cached a moment ago) would
 * be cancelled by the thunk condition, which reads as "not fulfilled".
 *
 * If any load fails the clock stays stopped (the thunk has already toasted why). Mount with a
 * `key` of the assignment, or let the dependency below reopen it when the key changes.
 */
export function useOpenStudyDeck(assignmentKey: string) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    let isCancelled = false;
    dispatch(studySessionActions.queueClockCleared());

    async function open() {
      const [cards, reviews] = await Promise.all([
        dispatch(
          studySessionActions.getMyDeckCards({
            params: { assignmentKey },
            config: { force: true, loadingMsg: "Loading your cards..." },
          }),
        ),
        dispatch(
          studySessionActions.getMyReviews({
            params: { assignmentKey },
            config: { force: true, loadingMsg: "Loading your progress..." },
          }),
        ),
        dispatch(
          studySessionActions.getMyAssignments({
            params: {},
            config: { force: true, loadingMsg: "Loading your decks..." },
          }),
        ),
      ]);
      if (isCancelled) return;
      if (cards.meta.requestStatus !== "fulfilled" || reviews.meta.requestStatus !== "fulfilled") return;
      dispatch(studySessionActions.queueClockStarted(new Date().toISOString()));
    }

    void open();
    return () => {
      isCancelled = true;
    };
  }, [dispatch, assignmentKey]);
}

/**
 * Returns the action for one press of "Study more": it lets more new cards in, or pulls the soonest
 * review cards forward, for this session only (nothing is stored or sent). The caller passes the
 * plan, the schedules and today's day, all read from the store by the component, so a hook that only
 * dispatches does not subscribe.
 */
export function useStudyMore() {
  const dispatch = useAppDispatch();

  function studyMore({
    assignmentKey,
    plan,
    schedules,
    day,
  }: {
    assignmentKey: string;
    plan: StudyMorePlan;
    schedules: Record<string, CardSchedule>;
    day: string;
  }) {
    dispatch(studySessionActions.studyMoreAdded(buildStudyMoreUpdate({ assignmentKey, plan, schedules, day })));
  }

  return { studyMore };
}

/**
 * Returns the action that records one answer. The caller mints `reviewKey` with
 * `crypto.randomUUID()` when the card is first shown (not when a button is pressed), so a retry of
 * the same answer repeats the key and the server counts it once. `force` is because a failed
 * answer must be able to run again, and the server deduplicates, not the thunk.
 */
export function useSubmitReview() {
  const dispatch = useAppDispatch();

  function submitReview(params: NewReviewParams) {
    // The next card is chosen at this instant. The clock moves first, so the answer that the
    // optimistic update adds (piece 5) carries the same time the queue is decided at.
    dispatch(studySessionActions.queueClockAdvanced(new Date().toISOString()));
    dispatch(studySessionActions.submitReview({ params, config: { force: true, showLoading: false } }));
  }

  return { submitReview };
}

/**
 * Returns the action that reports a card that does not make sense. It resolves when the request has
 * finished, whether it worked or not (the thunk has already toasted a failure), so the dialog can
 * close once it is done. A learner has one open report per card and the server enforces it, so a
 * double tap or a retry is refused with a plain message and nothing is added twice. `force` because
 * a failed report must be able to run again. This is the one success toast among the study hooks, by
 * decision: closing the dialog is otherwise the learner's only sign that it was sent, and the report
 * goes to a person they cannot see.
 */
export function useSubmitCardComplaint() {
  const dispatch = useAppDispatch();

  async function submitCardComplaint(params: SubmitCardComplaintParams) {
    await dispatch(
      studySessionActions.submitCardComplaint({
        params,
        config: { force: true, loadingMsg: "Sending...", successMsg: "Thanks, a manager will look at this card." },
      }),
    );
  }

  return { submitCardComplaint };
}
