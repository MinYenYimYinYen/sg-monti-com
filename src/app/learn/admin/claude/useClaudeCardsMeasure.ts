"use client";

import { useState } from "react";
import { MAX_TOOL_ITERATIONS, type AnthropicModelId } from "@/app/anthropic/anthropicConst";
import { buildTurnNotice, buildTurnStats, flattenConversation } from "@/app/anthropic/anthropicLogic";
import { runToolLoop } from "@/app/anthropic/anthropicToolLoop";
import type {
  CacheTtl,
  ChatMessage,
  ChatTurn,
  PageReferenceBlock,
  SendMessageParams,
} from "@/app/anthropic/AnthropicTypes";
import { sendViaClaudeCardsApi } from "@/app/learn/admin/claude/claudeCardsClient";
import { MEASURE_SYSTEM_PROMPT } from "@/app/learn/admin/claude/claudeCardsConst";
import { buildCallMeasurements } from "@/app/learn/admin/claude/claudeCardsLogic";
import type { CallMeasurement, SendMeasure } from "@/app/learn/admin/claude/ClaudeCardsTypes";
import { handleError } from "@/lib/errors/errorHandler";

type SendPromptParams = {
  text: string;
  model: AnthropicModelId;
  /** Undefined means caching is off. */
  cacheTtl: CacheTtl | undefined;
};

/**
 * The measurement page's conversation, in local state like `/anthropic`: a temporary surface that
 * proves the route, so the Redux slice and the saved session wait for piece 4. Pages are attached by
 * queuing a page reference, which goes into the next prompt as a block of its own. That is what a
 * `showPages` tool call will leave in the conversation, so the route is measured on the real shape.
 * Leaving the page loses it, on purpose.
 */
export function useClaudeCardsMeasure() {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [queuedReferences, setQueuedReferences] = useState<PageReferenceBlock[]>([]);
  const [measurements, setMeasurements] = useState<CallMeasurement[]>([]);

  function attachPages(reference: PageReferenceBlock) {
    setQueuedReferences((previous) => [...previous, reference]);
  }

  function removeQueuedReference(index: number) {
    setQueuedReferences((previous) => previous.filter((_, referenceIndex) => referenceIndex !== index));
  }

  async function sendPrompt({ text, model, cacheTtl }: SendPromptParams) {
    const trimmedText = text.trim();
    if (trimmedText === "" || pendingText !== null) return;

    const referencesForPrompt = queuedReferences;
    const prompt: ChatMessage = {
      role: "user",
      content: [...referencesForPrompt, { type: "text", text: trimmedText }],
    };
    const promptNumber = turns.length + 1;
    setPendingText(trimmedText);
    setQueuedReferences([]);

    // One entry per model call that succeeded, in step with the loop's own usage list.
    const measures: SendMeasure[] = [];
    async function send(callParams: SendMessageParams) {
      const result = await sendViaClaudeCardsApi(callParams);
      measures.push(result.measure);
      return result;
    }

    try {
      const loop = await runToolLoop({
        send,
        params: {
          model,
          system: MEASURE_SYSTEM_PROMPT,
          messages: [...flattenConversation(turns), prompt],
          cacheTtl,
        },
        tools: [],
      });

      // Toasted by handleError, and also kept on the turn so the failure stays visible in the chat.
      const errorMessage = loop.error === null ? null : handleError(loop.error).message;

      const turn: ChatTurn = {
        prompt,
        replies: loop.replies,
        stats: loop.usagePerCall.length > 0 ? buildTurnStats({ model, usagePerCall: loop.usagePerCall }) : null,
        notice: buildTurnNotice({
          stopReason: loop.stopReason,
          hitIterationCap: loop.hitIterationCap,
          forcedFinalAnswer: loop.forcedFinalAnswer,
          maxIterations: MAX_TOOL_ITERATIONS,
          errorMessage,
          hasReply: loop.replies.length > 0,
        }),
      };
      setTurns((previousTurns) => [...previousTurns, turn]);
      setMeasurements((previous) => [
        ...previous,
        ...buildCallMeasurements({ promptNumber, model, measures, usagePerCall: loop.usagePerCall }),
      ]);
      // A turn with no reply is never resent, so the pages it carried are not in the history. Queue them
      // again, or the next prompt would ask about pages Claude was never given.
      if (loop.replies.length === 0) setQueuedReferences(referencesForPrompt);
    } catch (e) {
      handleError(e);
      setQueuedReferences(referencesForPrompt);
    } finally {
      setPendingText(null);
    }
  }

  function clearChat() {
    setTurns([]);
    setQueuedReferences([]);
    setMeasurements([]);
  }

  return {
    turns,
    pendingText,
    queuedReferences,
    measurements,
    attachPages,
    removeQueuedReference,
    sendPrompt,
    clearChat,
  };
}
