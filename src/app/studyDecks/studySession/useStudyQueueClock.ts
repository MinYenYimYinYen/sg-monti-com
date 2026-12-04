import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { MAX_TIMER_DELAY_MS, WAKE_UP_MARGIN_MS } from "@/app/studyDecks/studySession/studySessionConst";
import { studySessionActions } from "@/app/studyDecks/studySession/studySessionSlice";
import { computeWakeDelayMs } from "@/app/studyDecks/studySession/studyQueueLogic";

// Two of the clock's four decision points (see `queueAsOf` in studySessionSlice.ts). The other two
// are the deck finishing loading (`useOpenStudyDeck`) and an answer (`useSubmitReview`). These
// listen to the outside world, which is what an effect is for. Each takes what it needs as an
// argument: the component selects the data, so a hook that only dispatches does not subscribe.

/**
 * Moves the clock when the tab becomes visible again, so a phone that slept does not resume on a
 * stale queue. It never starts a stopped clock. Call it once, from the study screen.
 */
export function useQueueClockOnVisible() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState !== "visible") return;
      dispatch(studySessionActions.queueClockAdvanced(new Date().toISOString()));
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [dispatch]);
}

/**
 * Moves the clock when a waiting card becomes available. Pass `wakeAt` (an instant, from
 * `studySessionSelect.nextAvailableAt`) only while nothing can be studied, which is the "done for
 * now" screen, and null otherwise. A wait too long for a timer is left to the tab coming back. The
 * effect depends on `wakeAt` alone, so it runs again only when the card it waits for changes.
 */
export function useQueueWakeUp({ wakeAt }: { wakeAt: string | null }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const delayMs = computeWakeDelayMs({
      wakeAt,
      now: new Date().toISOString(),
      marginMs: WAKE_UP_MARGIN_MS,
      maxDelayMs: MAX_TIMER_DELAY_MS,
    });
    if (delayMs === null) return;

    const timer = setTimeout(() => {
      dispatch(studySessionActions.queueClockAdvanced(new Date().toISOString()));
    }, delayMs);
    return () => clearTimeout(timer);
  }, [dispatch, wakeAt]);
}
