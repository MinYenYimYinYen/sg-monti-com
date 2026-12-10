"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import type { AppState } from "@/store";
import { ReportCardDialog } from "@/app/learn/_components/ReportCardDialog";
import { StudyCardView } from "@/app/learn/_components/StudyCardView";
import { buildAnswerHints } from "@/app/learn/_lib/answerHints";
import { STUDY_CONFIG } from "@/app/studyDecks/studyConfigConst";
import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import { studySessionSelect } from "@/app/studyDecks/studySession/studySessionSelect";
import { useSubmitReview } from "@/app/studyDecks/studySession/useStudySession";

/**
 * The card the learner is on, with its hints and the answer buttons. Mount it with a `key` made of
 * the card and how many times it has been answered, so every new card (and the same card coming
 * straight back) starts with its answer hidden, and the answer key below is minted afresh.
 *
 * The answer key is minted when the card is first shown, not when a button is pressed, so every
 * retry of one answer carries the same key and the server counts it once. The answer is optimistic:
 * the slice adds it at once and this component is replaced by the next card, so nothing here waits
 * on the server (`isSaving` is always false).
 */
export function ActiveStudyCard({ assignmentKey }: { assignmentKey: string }) {
  const { submitReview } = useSubmitReview();
  const [reviewKey] = useState(() => crypto.randomUUID());

  const nextCard = useSelector((state: AppState) => studySessionSelect.nextCard(state, assignmentKey));
  const schedules = useSelector((state: AppState) => studySessionSelect.schedules(state, assignmentKey));
  const assignment = useSelector((state: AppState) => studySessionSelect.myAssignment(state, assignmentKey));
  const asOf = useSelector(studySessionSelect.queueAsOf);

  if (nextCard === null || asOf === null) return null;
  const { card } = nextCard;

  const hints = buildAnswerHints({
    cardKey: card.cardKey,
    schedule: schedules[card.cardKey] ?? null,
    asOf,
    goalDate: assignment?.goalDate ?? null,
    showIntervalHints: STUDY_CONFIG.display.showIntervalHints,
    config: STUDY_CONFIG.scheduling,
  });

  function answer(outcome: ReviewOutcome) {
    submitReview({ reviewKey, assignmentKey, cardKey: card.cardKey, outcome });
  }

  return (
    <StudyCardView
      face={card}
      hints={hints}
      isSaving={false}
      onAnswerAction={answer}
      reportSlot={<ReportCardDialog assignmentKey={assignmentKey} cardKey={card.cardKey} />}
    />
  );
}
