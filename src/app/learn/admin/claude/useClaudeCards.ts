import { useAppDispatch } from "@/lib/hooks/redux";
import type { PageReferenceBlock } from "@/app/anthropic/AnthropicTypes";
import { claudeCardsActions, type CardTarget } from "@/app/learn/admin/claude/claudeCardsSlice";
import { approveClaudeCardsProposal, sendClaudeCardsPrompt } from "@/app/learn/admin/claude/claudeCardsThunks";

/** The actions only. Components select the conversation directly with `claudeCardsSelect`. */
export function useClaudeCards() {
  const dispatch = useAppDispatch();

  function sendPrompt(text: string) {
    void dispatch(sendClaudeCardsPrompt({ text }));
  }

  function approveProposal() {
    void dispatch(approveClaudeCardsProposal());
  }

  function queueReference(reference: PageReferenceBlock) {
    dispatch(claudeCardsActions.referenceQueued(reference));
  }

  function unqueueReference(index: number) {
    dispatch(claudeCardsActions.referenceUnqueued(index));
  }

  function launchFor(target: CardTarget) {
    dispatch(claudeCardsActions.launched(target));
  }

  function clearConversation() {
    dispatch(claudeCardsActions.conversationCleared());
  }

  function setImageSearchAllowed(allowed: boolean) {
    dispatch(claudeCardsActions.imageSearchAllowedSet(allowed));
  }

  return {
    sendPrompt,
    approveProposal,
    queueReference,
    unqueueReference,
    launchFor,
    clearConversation,
    setImageSearchAllowed,
  };
}
