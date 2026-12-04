"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import type { AppState } from "@/store";
import { Button } from "@/style/components/button";
import { describeDoneForNow, describeStudyMoreButton, describeTodaySummary } from "@/app/learn/_lib/studyScreenWording";
import { studySessionSelect } from "@/app/studyDecks/studySession/studySessionSelect";
import { useStudyMore } from "@/app/studyDecks/studySession/useStudySession";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

/**
 * What the learner sees when nothing can be studied now: what they did today, why nothing is
 * showing, when more will, and "Study more" when there is anything to load. It takes only the
 * assignment's key and reads the rest from the store. Mount it only once the clock has started.
 *
 * "Study more" is a session-only extra: today's limits come from the answers in the log, so after a
 * reload the limit shows as reached and the button is offered again.
 */
export function DoneForNow({ assignmentKey }: { assignmentKey: string }) {
  const { studyMore } = useStudyMore();
  const summary = useSelector((state: AppState) => studySessionSelect.todaySummary(state, assignmentKey));
  const queue = useSelector((state: AppState) => studySessionSelect.studyQueue(state, assignmentKey));
  const plan = useSelector((state: AppState) => studySessionSelect.studyMorePlan(state, assignmentKey));
  const schedules = useSelector((state: AppState) => studySessionSelect.schedules(state, assignmentKey));
  const isEveryCardLearned = useSelector((state: AppState) =>
    studySessionSelect.isEveryCardLearned(state, assignmentKey),
  );
  const nextAvailableAt = useSelector((state: AppState) => studySessionSelect.nextAvailableAt(state, assignmentKey));
  const asOf = useSelector(studySessionSelect.queueAsOf);

  if (queue === null || asOf === null) return null;

  const summaryLine = describeTodaySummary(summary);
  const nextAvailableInMinutes =
    nextAvailableAt === null ? null : Math.max(0, dateTimeStrings.minutesBetween({ from: asOf, to: nextAvailableAt }));
  const sentences = describeDoneForNow({
    isEveryCardLearned,
    nextAvailableInMinutes,
    heldBackNewCards: queue.heldBackNewCards,
    heldBackReviews: queue.heldBackReviews,
  });

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <h1 className="text-2xl font-bold text-foreground">You&apos;re done for now</h1>
        {summaryLine !== "" && <p className="text-base text-foreground">{summaryLine}</p>}
        {sentences.map((sentence) => (
          <p key={sentence} className="text-sm text-muted-foreground">
            {sentence}
          </p>
        ))}

        {plan !== null && (
          <Button
            variant="primary"
            intensity="soft"
            className="h-12 w-full text-base"
            onClick={() => studyMore({ assignmentKey, plan, schedules, day: dateTimeStrings.dayOf(asOf) })}
          >
            {describeStudyMoreButton(plan)}
          </Button>
        )}

        <Button asChild variant="primary" className="h-12 w-full text-base">
          <Link href="/learn">Back to my decks</Link>
        </Button>
      </div>
    </div>
  );
}
