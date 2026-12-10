"use client";

import { useEffect, useState } from "react";
import { Button } from "@/style/components/button";
import { AnswerButtons, type AnswerHints } from "@/app/learn/_components/AnswerButtons";
import { AnswerView } from "@/app/learn/_components/AnswerView";
import { CroppedPicture } from "@/app/learn/_components/CroppedPicture";
import type { StudyCardFace } from "@/app/learn/_lib/studyCardFace";
import { studyKeyAction } from "@/app/learn/_lib/studyKeys";
import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

/**
 * One card as the learner sees it: the picture (if any), the prompt, then "Show answer", then the
 * answer, the note and the two answer buttons. Built for a phone: it fills its parent's height, the
 * card scrolls, and the buttons stay in a bar at the bottom, in reach of a thumb. The parent must
 * give it a height (for example `h-full` inside a scroll-safe page), and a `key` of the card, so each
 * new card starts with its answer hidden and no effect has to reset anything.
 *
 * `onAnswerAction` null means a preview (the card editor's Preview): the buttons are drawn so the
 * layout is real but cannot be pressed, the keyboard shortcuts are off, and the answer can be hidden
 * again. Otherwise Space or Enter reveals, and 1 and 2 answer, which are for a desktop (a phone has
 * no keys). `isSaving` keeps the buttons off while an answer is in flight, so a double tap cannot
 * count twice.
 *
 * The picture is a card's own, found by `CroppedPicture` whether it is stored or still waiting in the
 * paste queue, so an unsaved draft previews correctly.
 */
export function StudyCardView({
  face,
  hints,
  isSaving,
  onAnswerAction,
  reportSlot = null,
}: {
  face: StudyCardFace;
  hints: AnswerHints | null;
  isSaving: boolean;
  onAnswerAction: ((outcome: ReviewOutcome) => void) | null;
  /** Where the learner's "report this card" trigger goes. A slot, not built here: a preview has none. */
  reportSlot?: React.ReactNode;
}) {
  const [isRevealed, setIsRevealed] = useState(false);
  const isPreview = onAnswerAction === null;

  useEffect(() => {
    if (onAnswerAction === null) return;

    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const action = studyKeyAction({
        key: event.key,
        isRevealed,
        hasModifier: event.ctrlKey || event.metaKey || event.altKey,
        isRepeat: event.repeat,
        targetTagName: target?.tagName ?? "",
        isTargetEditable: target?.isContentEditable ?? false,
      });
      if (action === null) return;
      event.preventDefault();
      if (action === "reveal") {
        setIsRevealed(true);
      } else if (!isSaving && onAnswerAction !== null) {
        onAnswerAction(action);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isRevealed, isSaving, onAnswerAction]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        {reportSlot !== null && <div className="-mb-2 flex justify-end">{reportSlot}</div>}
        {face.image !== null && (
          <CroppedPicture
            imageKey={face.image.imageKey}
            crop={face.image.crop}
            alt="The card's picture"
            className="w-full overflow-hidden rounded-md border border-border"
          />
        )}
        <p className="text-xl font-semibold text-foreground">{face.prompt}</p>

        {isRevealed && (
          <div className="flex flex-col gap-3 border-t border-border pt-4">
            <AnswerView answer={face.answer} />
            {face.note !== "" && <p className="text-sm text-muted-foreground">{face.note}</p>}
          </div>
        )}
      </div>

      {/* The safe-area padding keeps a phone's home bar off the buttons. It is 0 where there is none. */}
      <div className="shrink-0 border-t border-border bg-card p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {isRevealed ? (
          <div className="flex flex-col gap-2">
            <AnswerButtons
              hints={hints}
              isDisabled={isPreview || isSaving}
              onAnswerAction={(outcome) => onAnswerAction?.(outcome)}
            />
            {isPreview && (
              <Button variant="primary" intensity="ghost" size="sm" onClick={() => setIsRevealed(false)}>
                Hide answer
              </Button>
            )}
          </div>
        ) : (
          <Button
            variant="primary"
            intensity="soft"
            className="h-14 w-full text-base"
            onClick={() => setIsRevealed(true)}
          >
            Show answer
          </Button>
        )}
      </div>
    </div>
  );
}
