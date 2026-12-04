"use client";

import { Button } from "@/style/components/button";
import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

/**
 * What each button would do, already worded as a length of time ("10m", "5d"), or null for no hint
 * line. The buttons add "Show in" themselves. Whether to show them is decided by the caller (see
 * 04_LearnerUXPlan.md, "Interval hints"), not here.
 */
export type AnswerHints = { knew: string; missed: string };

/**
 * "I Missed" and "I Knew It", side by side. Each is 56px tall whether or not there is a hint line, so
 * the buttons do not change size when hints appear or go away, and 56px clears the 48px touch target
 * a phone needs. A label sits on its own line when there is no hint.
 */
export function AnswerButtons({
  hints,
  isDisabled,
  onAnswerAction,
}: {
  hints: AnswerHints | null;
  isDisabled: boolean;
  onAnswerAction: (outcome: ReviewOutcome) => void;
}) {
  return (
    <div className="flex gap-3">
      <Button
        variant="destructive"
        intensity="soft"
        disabled={isDisabled}
        className="h-14 flex-1 flex-col gap-0 text-base"
        onClick={() => onAnswerAction("missed")}
      >
        <span>I Missed</span>
        {hints !== null && <span className="text-xs font-normal">Show in {hints.missed}</span>}
      </Button>
      <Button
        variant="primary"
        disabled={isDisabled}
        className="h-14 flex-1 flex-col gap-0 text-base"
        onClick={() => onAnswerAction("knew")}
      >
        <span>I Knew It</span>
        {hints !== null && <span className="text-xs font-normal">Show in {hints.knew}</span>}
      </Button>
    </div>
  );
}
