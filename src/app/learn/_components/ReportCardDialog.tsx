"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Button } from "@/style/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/style/components/dialog";
import { COMPLAINT_ISSUE_MAX_CHARS } from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import { useSubmitCardComplaint } from "@/app/studyDecks/studySession/useStudySession";
import { TextAreaField } from "@/app/learn/admin/_components/TextAreaField";

/**
 * A flag on the study card that opens a dialog where the learner says what does not make sense about
 * it. It reports the card, so it does not answer it, and the clock is frozen while it is open. The
 * form is a child of the dialog content, which Radix unmounts when it closes, so every opening starts
 * with an empty box and no effect has to reset anything.
 */
export function ReportCardDialog({ assignmentKey, cardKey }: { assignmentKey: string; cardKey: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isSending && setIsOpen(open)}>
      <DialogTrigger asChild>
        <Button variant="primary" intensity="ghost" size="sm" aria-label="Report a problem with this card">
          <Flag className="h-4 w-4" />
          Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <ReportCardForm
          assignmentKey={assignmentKey}
          cardKey={cardKey}
          isSending={isSending}
          onSendingChangeAction={setIsSending}
          onCloseAction={() => setIsOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ReportCardForm({
  assignmentKey,
  cardKey,
  isSending,
  onSendingChangeAction,
  onCloseAction,
}: {
  assignmentKey: string;
  cardKey: string;
  isSending: boolean;
  onSendingChangeAction: (isSending: boolean) => void;
  onCloseAction: () => void;
}) {
  const { submitCardComplaint } = useSubmitCardComplaint();
  const [issue, setIssue] = useState("");

  const canSubmit = issue.trim() !== "" && !isSending;

  // The report says whether it worked with a toast, and the dialog closes either way (see SectionFormDialog).
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    onSendingChangeAction(true);
    await submitCardComplaint({ assignmentKey, cardKey, issue: issue.trim() });
    onSendingChangeAction(false);
    onCloseAction();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Report this card</DialogTitle>
        <DialogDescription>
          Does it not make sense, or does it look wrong? Tell a manager what is confusing and they will take a look.
        </DialogDescription>
      </DialogHeader>

      <TextAreaField
        id="card-complaint-issue"
        label="What is the problem?"
        value={issue}
        maxLength={COMPLAINT_ISSUE_MAX_CHARS}
        rows={4}
        autoFocus
        onChangeAction={setIssue}
      />

      <DialogFooter>
        <Button type="button" size="sm" variant="outline" disabled={isSending} onClick={onCloseAction}>
          Cancel
        </Button>
        <Button type="submit" size="sm" disabled={!canSubmit}>
          Send report
        </Button>
      </DialogFooter>
    </form>
  );
}