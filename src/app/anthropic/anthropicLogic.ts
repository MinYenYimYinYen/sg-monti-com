import {
  ALLOWED_MODELS,
  DEFAULT_MODEL,
  MAX_TOOL_ITERATIONS,
  MAX_TOOL_RESULT_CHARS,
  type AnthropicModelId,
} from "@/app/anthropic/anthropicConst";
import { computeTotalCost } from "@/app/anthropic/anthropicPricing";
import { totalCacheWriteTokens, totalInputTokens } from "@/app/anthropic/anthropicUsage";
import type {
  AnthropicStopReason,
  CacheTtl,
  ChatMessage,
  ChatTurn,
  ContentBlock,
  ConversationTotals,
  TextBlock,
  TokenUsage,
  ToolOutput,
  ToolResultBlock,
  ToolUseBlock,
  TurnStats,
} from "@/app/anthropic/AnthropicTypes";

/** A select hands back a plain string; anything not on the allowlist falls back to the default. */
export function parseModelId(value: string): AnthropicModelId {
  return ALLOWED_MODELS.find((modelId) => modelId === value) ?? DEFAULT_MODEL;
}

/** A select hands back a plain string; "off" and anything unknown mean no caching. */
export function parseCacheTtl(value: string): CacheTtl | undefined {
  return value === "5m" || value === "1h" ? value : undefined;
}

/** What the next prompt will resend, from the latest turn that was kept in the history. */
export function latestContextTokens(turns: ChatTurn[]): number {
  for (let index = turns.length - 1; index >= 0; index -= 1) {
    const { replies, stats } = turns[index];
    if (replies.length > 0 && stats !== null) return stats.contextTokens;
  }
  return 0;
}

export function findTextBlocks(blocks: ContentBlock[]): TextBlock[] {
  return blocks.filter((block): block is TextBlock => block.type === "text");
}

export function findToolUses(blocks: ContentBlock[]): ToolUseBlock[] {
  return blocks.filter((block): block is ToolUseBlock => block.type === "tool_use");
}

export function extractText(blocks: ContentBlock[]): string {
  return findTextBlocks(blocks)
    .map((block) => block.text)
    .join("\n\n");
}

/**
 * Adds every field. The cache fields appear on the result only if some call had them, so a total over
 * calls that never asked for caching is identical to what this returned before caching existed.
 */
export function sumUsage(usagePerCall: TokenUsage[]): TokenUsage {
  const total: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  for (const usage of usagePerCall) {
    total.inputTokens += usage.inputTokens;
    total.outputTokens += usage.outputTokens;
    if (usage.cacheReadTokens !== undefined) total.cacheReadTokens = (total.cacheReadTokens ?? 0) + usage.cacheReadTokens;
    if (usage.cacheWrite5mTokens !== undefined) {
      total.cacheWrite5mTokens = (total.cacheWrite5mTokens ?? 0) + usage.cacheWrite5mTokens;
    }
    if (usage.cacheWrite1hTokens !== undefined) {
      total.cacheWrite1hTokens = (total.cacheWrite1hTokens ?? 0) + usage.cacheWrite1hTokens;
    }
  }
  return total;
}

/** A tool can return a lot. The cap keeps one result from filling the next request. */
export function truncateToolResult(text: string): string {
  if (text.length === 0) return "(no output)";
  if (text.length <= MAX_TOOL_RESULT_CHARS) return text;
  return `${text.slice(0, MAX_TOOL_RESULT_CHARS)}\n[truncated: ${text.length - MAX_TOOL_RESULT_CHARS} more characters]`;
}

/**
 * The user message that answers a model reply's tool calls. The `tool_result` blocks come first, as
 * the API requires, and any attachments the tools returned follow them in the same message, so the
 * history stays append-only (which keeps a cached prefix valid).
 */
export function buildToolResultMessage({
  results,
  attachments = [],
}: {
  results: ToolResultBlock[];
  attachments?: ContentBlock[];
}): ChatMessage {
  return { role: "user", content: [...results, ...attachments] };
}

/** Splits what a tool returned into the text Claude reads and the blocks to attach beside it. */
export function splitToolOutput(output: ToolOutput): { text: string; attachments: ContentBlock[] } {
  return typeof output === "string" ? { text: output, attachments: [] } : output;
}

/**
 * Keeps only a history that is safe to send again: it must end on an assistant message that has
 * answer text and no unanswered tool call. A reply cut off by an error, the iteration cap or a
 * token limit that was spent on thinking would otherwise make the next request invalid.
 */
export function trimToLastCompleteReply(replies: ChatMessage[]): ChatMessage[] {
  for (let index = replies.length - 1; index >= 0; index -= 1) {
    const { role, content } = replies[index];
    if (role === "assistant" && findToolUses(content).length === 0 && findTextBlocks(content).length > 0) {
      return replies.slice(0, index + 1);
    }
  }
  return [];
}

/** The conversation as the API wants it: every kept turn, oldest first. */
export function flattenConversation(turns: ChatTurn[]): ChatMessage[] {
  return turns.filter((turn) => turn.replies.length > 0).flatMap((turn) => [turn.prompt, ...turn.replies]);
}

export function buildTurnStats({
  model,
  usagePerCall,
}: {
  model: AnthropicModelId;
  usagePerCall: TokenUsage[];
}): TurnStats {
  const total = sumUsage(usagePerCall);
  const lastCall = usagePerCall[usagePerCall.length - 1];
  const cachingWasOn = total.cacheReadTokens !== undefined;
  return {
    model,
    apiCalls: usagePerCall.length,
    // The whole prompt, cached or not, so the figure means the same with caching on or off.
    inputTokens: totalInputTokens(total),
    outputTokens: total.outputTokens,
    costUsd: computeTotalCost({ model, usagePerCall }),
    // Input already includes the whole history, so the next prompt resends this plus the reply.
    contextTokens: lastCall ? totalInputTokens(lastCall) + lastCall.outputTokens : 0,
    ...(cachingWasOn
      ? { cacheReadTokens: total.cacheReadTokens ?? 0, cacheWriteTokens: totalCacheWriteTokens(total) }
      : {}),
  };
}

export function sumConversationTotals(turns: ChatTurn[]): ConversationTotals {
  return turns.reduce<ConversationTotals>(
    (totals, { stats }) =>
      stats === null
        ? totals
        : {
            apiCalls: totals.apiCalls + stats.apiCalls,
            inputTokens: totals.inputTokens + stats.inputTokens,
            outputTokens: totals.outputTokens + stats.outputTokens,
            costUsd: totals.costUsd + stats.costUsd,
          },
    { apiCalls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 },
  );
}

export function buildTurnNotice({
  stopReason,
  hitIterationCap,
  forcedFinalAnswer,
  maxIterations,
  errorMessage,
  hasReply,
}: {
  stopReason: AnthropicStopReason | null;
  hitIterationCap: boolean;
  forcedFinalAnswer: boolean;
  maxIterations: number;
  errorMessage: string | null;
  hasReply: boolean;
}): string | null {
  if (errorMessage !== null) return `The run failed part way: ${errorMessage}`;
  if (hitIterationCap) return `Stopped after ${maxIterations} model calls, the limit for one prompt.`;
  if (stopReason === "max_tokens") {
    return "The reply was cut off at the token limit. Thinking tokens count toward it, so a long internal think can leave little for the answer.";
  }
  if (stopReason === "refusal") return "The model declined to answer.";
  if (!hasReply) return "The model returned no answer text.";
  if (forcedFinalAnswer) {
    return `Reached the limit of ${maxIterations} model calls, so this answer was written without further tool use.`;
  }
  return null;
}

/**
 * The finished turn for one prompt, from what the tool loop returned. Written once because every
 * consumer (`useAnthropicChat`, `askAway`, the card-writing conversation) assembled it the same way.
 * `errorMessage` comes from the caller because turning a thrown error into a message is client
 * error handling (`handleError`), which this pure module does not know. The loop is typed by the
 * fields used, so this file need not import the loop that imports it.
 */
export function buildChatTurn({
  prompt,
  model,
  loop,
  errorMessage,
}: {
  prompt: ChatMessage;
  model: AnthropicModelId;
  loop: {
    replies: ChatMessage[];
    usagePerCall: TokenUsage[];
    stopReason: AnthropicStopReason | null;
    hitIterationCap: boolean;
    forcedFinalAnswer: boolean;
  };
  errorMessage: string | null;
}): ChatTurn {
  return {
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
}
