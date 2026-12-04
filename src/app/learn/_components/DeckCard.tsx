"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import type { AppState } from "@/store";
import { Button } from "@/style/components/button";
import { StandingBar } from "@/app/learn/_components/StandingBar";
import {
  describeGoalLine,
  describeLearnedCount,
  describeNeededPace,
  describeTodayCounts,
  describeWhyWaiting,
  isGoalPast,
} from "@/app/learn/_lib/deckCardWording";
import { studySessionSelect } from "@/app/studyDecks/studySession/studySessionSelect";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

/**
 * One assigned deck on the learner's list: where they stand, what today holds, and the way in. It
 * takes only the assignment's key and reads the rest from the store. Render it only once the clock
 * has started, so `asOf` is never null (the list does). Built for a phone: a single column, and a
 * button 48px tall or more.
 *
 * The button always goes to the study screen, which is also where "done for now" is explained and
 * where more can be studied. Only its wording changes when nothing is available now.
 */
export function DeckCard({ assignmentKey }: { assignmentKey: string }) {
  const assignment = useSelector((state: AppState) => studySessionSelect.myAssignment(state, assignmentKey));
  const standing = useSelector(studySessionSelect.deckStandings).find((deckStanding) => deckStanding.assignmentKey === assignmentKey);
  const asOf = useSelector(studySessionSelect.queueAsOf);

  if (!assignment || !standing || asOf === null) return null;

  const today = dateTimeStrings.dayOf(asOf);
  const goalLine = describeGoalLine({ goalDate: assignment.goalDate, today });
  const paceLine = describeNeededPace(standing.neededPace);
  const waitingLine = describeWhyWaiting(standing);

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">{assignment.title}</h2>
        {assignment.description !== "" && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{assignment.description}</p>
        )}
        {goalLine !== "" && (
          <p className={isGoalPast({ goalDate: assignment.goalDate, today }) ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {goalLine}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <StandingBar
          learned={standing.learned}
          learning={standing.learning}
          notStarted={standing.notStarted}
          totalCards={standing.totalCards}
        />
        <p className="text-sm text-muted-foreground">{describeLearnedCount(standing)}</p>
        {paceLine !== "" && <p className="text-sm text-foreground">{paceLine}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">Today: {describeTodayCounts(standing)}</p>
        {waitingLine !== "" && <p className="text-sm text-muted-foreground">{waitingLine}</p>}
      </div>

      {standing.totalCards === 0 ? (
        <Button disabled className="h-12 w-full text-base">
          No cards yet
        </Button>
      ) : (
        <Button
          asChild
          variant="primary"
          intensity={standing.canStudyNow ? "solid" : "soft"}
          className="h-12 w-full text-base"
        >
          <Link href={`/learn/assigned/${assignmentKey}`}>{standing.canStudyNow ? "Study" : "Done for now"}</Link>
        </Button>
      )}
    </li>
  );
}
