"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { Sparkles } from "lucide-react";
import { Button } from "@/style/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/style/components/dialog";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { planClaudeLaunch } from "@/app/learn/admin/claude/claudeCardsLogic";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";
import { useClaudeCards } from "@/app/learn/admin/claude/useClaudeCards";

const CLAUDE_CARDS_HREF = "/learn/admin/claude";

/**
 * Opens the card-writing workspace for this section, so the manager never picks the deck and section
 * again. The target travels in the store, not the URL, because the conversation is there too. Another
 * section's open conversation is only replaced after asking, since its unapproved proposal would be
 * lost; and not at all while a prompt or an approval is running, because those would finish into the
 * new conversation.
 *
 * The workspace needs the capabilities its route checks (having a conversation with Claude, reading
 * stored PDFs) and saving cards, so the button is disabled, not hidden, without them.
 */
export function WriteCardsWithClaudeButton({ deckKey, sectionKey }: { deckKey: string; sectionKey: string }) {
  const router = useRouter();
  const { launchFor } = useClaudeCards();
  const allows = useSelector(userCapabilitiesSelect.allows);
  const currentTarget = useSelector(claudeCardsSelect.target);
  const turns = useSelector(claudeCardsSelect.turns);
  const queuedReferences = useSelector(claudeCardsSelect.queuedReferences);
  const pendingText = useSelector(claudeCardsSelect.pendingText);
  const isApproving = useSelector(claudeCardsSelect.isApproving);
  const [isConfirming, setIsConfirming] = useState(false);

  const canUse = allows(can.claudeRequests.write) && allows(can.storedPdf.read) && allows(can.studyCards.write);
  const isBusy = pendingText !== null || isApproving;
  const nextTarget = { deckKey, sectionKey };
  const plan = planClaudeLaunch({
    currentTarget,
    nextTarget,
    // A first prompt still being answered has no turn yet, but it is a conversation that would be cut off.
    hasConversation: turns.length > 0 || queuedReferences.length > 0 || isBusy,
  });

  function open() {
    launchFor(nextTarget);
    router.push(CLAUDE_CARDS_HREF);
  }

  return (
    <>
      <Button
        size="sm"
        variant="primary"
        intensity="soft"
        disabled={!canUse}
        onClick={() => (plan === "replace" ? setIsConfirming(true) : open())}
      >
        <Sparkles />
        Write cards with Claude
      </Button>

      <Dialog open={isConfirming} onOpenChange={(isOpen) => !isOpen && setIsConfirming(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Start a new conversation?</DialogTitle>
            <DialogDescription>
              A card-writing conversation for another section is still open. Starting here clears it, including any
              cards Claude proposed that have not been approved.
              {isBusy ? " Wait for it to finish first: Claude is still working on it." : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" size="sm" variant="outline" onClick={() => setIsConfirming(false)}>
              Keep it
            </Button>
            <Button type="button" size="sm" variant="destructive" disabled={isBusy} onClick={open}>
              Clear it and start here
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
