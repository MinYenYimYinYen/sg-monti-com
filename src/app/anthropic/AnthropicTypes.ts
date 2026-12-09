import type { AnthropicModelId } from "@/app/anthropic/anthropicConst";

// These are this module's own types, not the SDK's, so client code never imports the SDK. Content
// blocks keep the API's snake_case field names because they are sent back to Anthropic verbatim
// (a thinking block's signature, for one, must come back unmodified).

export type TextBlock = { type: "text"; text: string };
export type ThinkingBlock = { type: "thinking"; thinking: string; signature: string };
export type RedactedThinkingBlock = { type: "redacted_thinking"; data: string };
export type ToolUseBlock = { type: "tool_use"; id: string; name: string; input: unknown };
export type ToolResultBlock = { type: "tool_result"; tool_use_id: string; content: string; is_error?: boolean };

/**
 * A PDF the model reads, text and page images both. Only server code builds one: it is too large to
 * round-trip through the browser chat or to save with a conversation, so `sendMessageParamsSchema`
 * and `chatMessageSchema` deliberately do not accept it. Check a request that holds one with
 * `checkSendMessageParams`.
 */
export type DocumentBlock = {
  type: "document";
  source: { type: "base64"; media_type: "application/pdf"; data: string };
  title?: string;
  /**
   * Ours, not the API's: asks for a cache breakpoint on this block when the request has caching on, and
   * is ignored otherwise. `expandPageReferences` sets it. The API only looks 20 blocks back from a
   * breakpoint for an earlier write, and one document per page can push the next request's last block
   * further than that from the previous one, so a breakpoint on the last page of a reference keeps a
   * fixed point in the prefix for the lookback to find.
   */
  cacheBreakpoint?: boolean;
};

/**
 * A pointer to a range of a stored PDF's pages, kept in the conversation in place of the pages
 * themselves. Bytes never reach the browser: the feature's server route turns each reference into one
 * `DocumentBlock` per page (`expandPageReferences`) just before the call. The browser route
 * `/anthropic/api` does not accept it, because the pages would not exist there.
 */
export type PageReferenceBlock = { type: "pageReference"; pdfKey: string; firstPage: number; lastPage: number };

/**
 * A picture the model looks at. Server-built only, like `DocumentBlock`: the browser schemas do not accept
 * it. A reference (`CommonsImageReferenceBlock`) stands in for it in the conversation.
 */
export type ImageBlock = {
  type: "image";
  source: { type: "base64"; media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };
};

/**
 * A pointer to a Wikimedia Commons photo, kept in the conversation in place of its bytes. The feature's
 * server route turns it into an `ImageBlock` just before the call (`expandImageReferences`). `fileTitle` is
 * the Commons title, such as "File:Sitophilus oryzae.jpg", and `widthPx` the thumbnail width asked for.
 */
export type CommonsImageReferenceBlock = { type: "commonsImageReference"; fileTitle: string; widthPx: number };

export type ContentBlock =
  | TextBlock
  | ThinkingBlock
  | RedactedThinkingBlock
  | ToolUseBlock
  | ToolResultBlock
  | DocumentBlock
  | PageReferenceBlock
  | ImageBlock
  | CommonsImageReferenceBlock;

export type ChatMessage = { role: "user" | "assistant"; content: ContentBlock[] };

export type AnthropicStopReason =
  | "end_turn"
  | "max_tokens"
  | "stop_sequence"
  | "tool_use"
  | "pause_turn"
  | "refusal"
  | "model_context_window_exceeded";

/** How long a cached prefix lives after it was last used. A longer lifetime costs more to write. */
export type CacheTtl = "5m" | "1h";

/**
 * One model call's tokens. With caching, `inputTokens` is only what the API neither read from nor wrote
 * to the cache, so use `totalInputTokens` for the whole prompt. The cache fields are absent when the
 * request did not ask for caching, which is how "off" is told apart from "on but nothing was cached".
 */
export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWrite5mTokens?: number;
  cacheWrite1hTokens?: number;
};

export type ToolInputSchema = { type: "object"; [key: string]: unknown };

/** `none` keeps the tools in the request, so earlier tool calls stay valid, but the model may not call one. */
export type ToolChoice = "auto" | "none";

/** What the server needs to know about a tool. The function that runs it never leaves the caller. */
export type ToolSchema = { name: string; description: string; inputSchema: ToolInputSchema };

/**
 * What a tool hands back: the text the model reads, or text plus blocks to attach to the conversation.
 * A tool result is only text, so a picture or a page reference travels beside it, in the same user
 * message and after the `tool_result` blocks, which the API requires to come first.
 */
export type ToolOutput = string | { text: string; attachments: ContentBlock[] };

/** A tool as the caller holds it. `run` validates the model's input itself and throws on bad input. */
export type AnthropicTool = ToolSchema & { run: (rawInput: unknown) => Promise<ToolOutput> };

export type SendMessageParams = {
  model?: AnthropicModelId;
  system?: string;
  messages: ChatMessage[];
  tools?: ToolSchema[];
  toolChoice?: ToolChoice;
  maxTokens?: number;
  /**
   * Turns on prompt caching with this lifetime: the API caches the whole prompt up to its last block
   * and moves that point forward as the conversation grows. Off when absent. A prompt shorter than the
   * model's minimum (512 tokens on the 5.5 models) is simply not cached.
   */
  cacheTtl?: CacheTtl;
  /**
   * Replaces the client's default timeout for this call. A long answer (many cards from a PDF) can
   * outlast it. Setting it also turns off the SDK's retry, because the caller owns the time budget.
   * Server callers only: the browser schema does not accept it, so it is stripped there.
   */
  timeoutMs?: number;
  /**
   * How much the model thinks before and while answering. Lower spends fewer tokens on thinking, which
   * count toward `maxTokens`. Left to the model's default when absent. Server callers only, like `timeoutMs`.
   */
  effort?: "low" | "medium" | "high";
};

export type SendMessageResult = {
  content: ContentBlock[];
  stopReason: AnthropicStopReason | null;
  usage: TokenUsage;
  model: string;
};

/** Everything one prompt cost, across every model call it took. */
export type TurnStats = {
  model: AnthropicModelId;
  apiCalls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  /** What the next prompt will resend as context, taken from the last call's input plus its reply. */
  contextTokens: number;
  /** `inputTokens` above counts the whole prompt, cached or not. These split it, and are set only when caching was on. */
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
};

/**
 * One prompt and everything that came back for it. A turn with no replies (the run failed after
 * spending tokens) is shown but never resent as context.
 */
export type ChatTurn = {
  prompt: ChatMessage;
  replies: ChatMessage[];
  stats: TurnStats | null;
  notice: string | null;
};

export type ConversationTotals = {
  apiCalls: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
};
