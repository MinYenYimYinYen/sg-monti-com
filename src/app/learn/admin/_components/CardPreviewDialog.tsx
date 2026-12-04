"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/style/components/dialog";
import { StudyCardView } from "@/app/learn/_components/StudyCardView";
import type { StudyCardFace } from "@/app/learn/_lib/studyCardFace";

/**
 * Shows a card the way a learner will see it, in a phone-sized frame even on a desktop, so the
 * manager sees how a long answer scrolls and where the buttons sit. Nothing is saved, and the buttons
 * are drawn but cannot be pressed. Closing it leaves the editor's draft untouched.
 */
export function CardPreviewDialog({ face, onCloseAction }: { face: StudyCardFace; onCloseAction: () => void }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onCloseAction()}>
      <DialogContent className="flex h-[80dvh] max-w-sm flex-col gap-3 overflow-hidden p-0">
        <DialogHeader className="px-4 pt-4">
          <DialogTitle>Preview</DialogTitle>
          <DialogDescription>How the learner sees this card on a phone. Nothing is saved.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 border-t border-border">
          <StudyCardView face={face} hints={null} isSaving={false} onAnswerAction={null} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
