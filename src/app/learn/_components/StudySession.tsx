"use client";

import { useSelector } from "react-redux";
import type { AppState } from "@/store";
import { ActiveStudyCard } from "@/app/learn/_components/ActiveStudyCard";
import { DoneForNow } from "@/app/learn/_components/DoneForNow";
import { StudyTopBar } from "@/app/learn/_components/StudyTopBar";
import { useStoredImages } from "@/app/storedImage/useStoredImages";
import { studySessionSelect } from "@/app/studyDecks/studySession/studySessionSelect";
import { useQueueClockOnVisible, useQueueWakeUp } from "@/app/studyDecks/studySession/useStudyQueueClock";
import { useOpenStudyDeck } from "@/app/studyDecks/studySession/useStudySession";

/**
 * The study screen for one assignment. Mount it inside the `studySession.read` gate, with a `key` of
 * the assignment. It loads the deck and starts the frozen clock, shows the next card, and shows
 * "done for now" when nothing can be studied. It renders nothing for the deck until the clock has
 * started, so the learner never sees a half-decided queue.
 *
 * Three of the clock's four decision points are mounted here: the deck finishing loading, the tab
 * becoming visible, and (only while nothing can be studied) the wake-up timer for the soonest card
 * to come back. The fourth, an answer, is in `ActiveStudyCard`. The picture metadata is loaded for
 * `CroppedPicture`, which cannot size a picture without it.
 *
 * It fills its parent's height, and each part scrolls on its own, because the root layout clips
 * overflow.
 */
export function StudySession({ assignmentKey }: { assignmentKey: string }) {
  useOpenStudyDeck(assignmentKey);
  useQueueClockOnVisible();
  useStoredImages();

  const assignment = useSelector((state: AppState) => studySessionSelect.myAssignment(state, assignmentKey));
  const queue = useSelector((state: AppState) => studySessionSelect.studyQueue(state, assignmentKey));
  const nextCard = useSelector((state: AppState) => studySessionSelect.nextCard(state, assignmentKey));
  const nextAvailableAt = useSelector((state: AppState) => studySessionSelect.nextAvailableAt(state, assignmentKey));
  const answerCount = useSelector((state: AppState) => studySessionSelect.nextCardAnswerCount(state, assignmentKey));

  useQueueWakeUp({ wakeAt: nextCard === null ? nextAvailableAt : null });

  if (queue === null) {
    return <div className="h-full overflow-y-auto p-6 text-sm text-muted-foreground">Loading your cards...</div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <StudyTopBar title={assignment?.title ?? ""} queue={queue} currentKind={nextCard?.kind ?? null} />
      <div className="min-h-0 flex-1">
        {nextCard === null ? (
          <DoneForNow assignmentKey={assignmentKey} />
        ) : (
          <ActiveStudyCard key={`${nextCard.card.cardKey}:${answerCount}`} assignmentKey={assignmentKey} />
        )}
      </div>
    </div>
  );
}
