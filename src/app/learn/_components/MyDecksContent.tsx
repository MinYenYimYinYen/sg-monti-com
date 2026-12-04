"use client";

import { useSelector } from "react-redux";
import { DeckCard } from "@/app/learn/_components/DeckCard";
import { studySessionSelect } from "@/app/studyDecks/studySession/studySessionSelect";
import { useQueueClockOnVisible, useQueueWakeUp } from "@/app/studyDecks/studySession/useStudyQueueClock";
import { useOpenDeckList } from "@/app/studyDecks/studySession/useStudySession";

/**
 * The learner's deck list: one card per assignment, always shown, even for a single one, because the
 * card carries the progress and pace a shortcut would hide. It owns the page's scroll, since the root
 * layout clips overflow, and pads the bottom for a phone's home bar. Mount it inside the
 * `studySession.read` gate.
 *
 * The clock is the frozen one the study screen uses. It starts when the list has loaded, moves when
 * the tab comes back, and moves when the soonest waiting card comes due, so the counts stay right
 * without changing under the learner's thumb.
 */
export function MyDecksContent() {
  useOpenDeckList();
  useQueueClockOnVisible();

  const queueAsOf = useSelector(studySessionSelect.queueAsOf);
  const deckStandings = useSelector(studySessionSelect.deckStandings);
  const soonestAvailableAt = useSelector(studySessionSelect.soonestAvailableAt);
  useQueueWakeUp({ wakeAt: soonestAvailableAt });

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-xl flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <h1 className="text-2xl font-bold text-foreground">My decks</h1>

        {queueAsOf === null ? (
          <p className="text-sm text-muted-foreground">Loading your decks...</p>
        ) : deckStandings.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing is assigned to you yet. Ask your manager.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {deckStandings.map((standing) => (
              <DeckCard key={standing.assignmentKey} assignmentKey={standing.assignmentKey} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
