import Anthropic, {
  APIConnectionError,
  APIConnectionTimeoutError,
  APIError,
  AuthenticationError,
  BadRequestError,
  ContentTooLargeError,
  OverloadedError,
  PaymentRequiredError,
  PermissionDeniedError,
  RateLimitError,
} from "@anthropic-ai/sdk";
import {
  ANTHROPIC_MAX_RETRIES,
  ANTHROPIC_TIMEOUT_MS,
  DEFAULT_MAX_TOKENS,
  DEFAULT_MODEL,
} from "@/app/anthropic/anthropicConst";
import type {
  AnthropicStopReason,
  CacheTtl,
  ChatMessage,
  ContentBlock,
  SendMessageParams,
  SendMessageResult,
  TokenUsage,
} from "@/app/anthropic/AnthropicTypes";
import { AppError } from "@/lib/errors/AppError";

// The only file that imports the SDK, and it must never reach client code: it holds the API key.

let cachedClient: Anthropic | null = null;

function getClient(): Anthropic {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.SGMONTI_ANTHROPIC_KEY?.trim();
  if (!apiKey) {
    throw new AppError({
      message:
        "The Claude API is not set up: SGMONTI_ANTHROPIC_KEY is missing on the server.",
      type: "EXTERNAL_ERROR",
      statusCode: 503,
    });
  }
  cachedClient = new Anthropic({ apiKey, timeout: ANTHROPIC_TIMEOUT_MS, maxRetries: ANTHROPIC_MAX_RETRIES });
  return cachedClient;
}

function externalError({ message, statusCode }: { message: string; statusCode: number }): AppError {
  return new AppError({ message, type: "EXTERNAL_ERROR", statusCode });
}

/**
 * Turns an SDK failure into a message the user can act on. Upstream status codes and bodies stay
 * on the server; only plain-language text goes back. Anything unrecognised is rethrown as is, so
 * the handler logs it as a bug and the user sees the generic message.
 */
export function toAppError(e: unknown): unknown {
  if (e instanceof AppError) return e;
  if (e instanceof AuthenticationError || e instanceof PermissionDeniedError) {
    return externalError({
      message:
        "Anthropic rejected the server's API key. Check SGMONTI_ANTHROPIC_KEY.",
      statusCode: 502,
    });
  }
  if (e instanceof PaymentRequiredError) {
    return externalError({ message: "The Anthropic account has no credit left.", statusCode: 502 });
  }
  if (e instanceof RateLimitError) {
    return externalError({ message: "Anthropic is rate limiting requests. Wait a moment and try again.", statusCode: 429 });
  }
  if (e instanceof OverloadedError) {
    return externalError({ message: "Anthropic is overloaded right now. Try again shortly.", statusCode: 503 });
  }
  if (e instanceof APIConnectionTimeoutError) {
    return externalError({ message: "Anthropic took too long to answer. Try again.", statusCode: 504 });
  }
  if (e instanceof APIConnectionError) {
    return externalError({ message: "Could not reach Anthropic from the server.", statusCode: 502 });
  }
  if (e instanceof ContentTooLargeError) {
    return externalError({ message: "The request was too large for Anthropic. Clear the conversation.", statusCode: 413 });
  }
  if (e instanceof BadRequestError) {
    // The message describes what was wrong with the request (for example a bad tool schema) and carries no secrets.
    return externalError({ message: `Anthropic rejected the request: ${e.message}`, statusCode: 400 });
  }
  if (e instanceof APIError) {
    return externalError({ message: "Anthropic returned an error. Try again.", statusCode: 502 });
  }
  return e;
}

/** Keeps the blocks the chat understands. Server-run tool blocks are never requested, so none are expected. */
function mapResponseBlocks(blocks: Anthropic.ContentBlock[]): ContentBlock[] {
  const mapped: ContentBlock[] = [];
  for (const block of blocks) {
    if (block.type === "text") mapped.push({ type: "text", text: block.text });
    else if (block.type === "thinking") {
      mapped.push({ type: "thinking", thinking: block.thinking, signature: block.signature });
    } else if (block.type === "redacted_thinking") mapped.push({ type: "redacted_thinking", data: block.data });
    else if (block.type === "tool_use") {
      mapped.push({ type: "tool_use", id: block.id, name: block.name, input: block.input });
    }
  }
  return mapped;
}

/**
 * Our messages as the SDK wants them. Two blocks are ours alone: a document's `cacheBreakpoint` becomes
 * a real `cache_control` (only when the request has caching on, and with its lifetime, because a
 * request that mixes lifetimes on its last blocks is rejected), and a page reference must already have
 * been expanded into documents, since this file cannot read pages and a reference has no meaning to
 * the API.
 */
function toSdkMessages({
  messages,
  cacheTtl,
}: {
  messages: ChatMessage[];
  cacheTtl: CacheTtl | undefined;
}): Anthropic.MessageParam[] {
  return messages.map((message) => ({
    role: message.role,
    content: message.content.map((block): Anthropic.ContentBlockParam => {
      if (block.type === "pageReference") {
        throw new AppError({
          message: "A page reference reached the Claude call without being expanded into pages.",
          type: "SERVER_ERROR",
          statusCode: 500,
        });
      }
      if (block.type === "commonsImageReference") {
        throw new AppError({
          message: "A picture reference reached the Claude call without being expanded into the picture.",
          type: "SERVER_ERROR",
          statusCode: 500,
        });
      }
      if (block.type === "document") {
        const { cacheBreakpoint, ...document } = block;
        return cacheBreakpoint && cacheTtl
          ? { ...document, cache_control: { type: "ephemeral", ttl: cacheTtl } }
          : document;
      }
      return block;
    }),
  }));
}

/**
 * The cache fields are filled in only when the request asked for caching, so a caller that did not
 * opt in gets the same usage as before. The write breakdown by lifetime is read from `cache_creation`;
 * if the API omits it, the whole write is taken to be at the lifetime that was asked for.
 */
function mapUsage({ usage, cacheTtl }: { usage: Anthropic.Usage; cacheTtl: CacheTtl | undefined }): TokenUsage {
  const base: TokenUsage = { inputTokens: usage.input_tokens, outputTokens: usage.output_tokens };
  if (cacheTtl === undefined) return base;

  const written = usage.cache_creation_input_tokens ?? 0;
  const breakdown = usage.cache_creation;
  return {
    ...base,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWrite5mTokens: breakdown ? breakdown.ephemeral_5m_input_tokens : cacheTtl === "5m" ? written : 0,
    cacheWrite1hTokens: breakdown ? breakdown.ephemeral_1h_input_tokens : cacheTtl === "1h" ? written : 0,
  };
}

/** Sends one request. Expects params already checked by `parseSendMessageParams`. */
export async function sendToAnthropic(params: SendMessageParams): Promise<SendMessageResult> {
  const client = getClient();
  const model = params.model ?? DEFAULT_MODEL;

  try {
    const response = await client.messages.create(
      {
        model,
        max_tokens: params.maxTokens ?? DEFAULT_MAX_TOKENS,
        messages: toSdkMessages({ messages: params.messages, cacheTtl: params.cacheTtl }),
        // Top level, so the API keeps the cache point on the last block as the conversation grows.
        ...(params.cacheTtl ? { cache_control: { type: "ephemeral" as const, ttl: params.cacheTtl } } : {}),
        ...(params.effort ? { output_config: { effort: params.effort } } : {}),
        ...(params.system ? { system: params.system } : {}),
        ...(params.tools && params.tools.length > 0
          ? {
              tools: params.tools.map(({ name, description, inputSchema }) => ({
                name,
                description,
                // Our schema type is looser than the SDK's, which declares `required` and `properties`.
                input_schema: inputSchema as Anthropic.Tool["input_schema"],
              })),
              ...(params.toolChoice ? { tool_choice: { type: params.toolChoice } } : {}),
            }
          : {}),
      },
      // A caller that sets a timeout owns its whole time budget, so the SDK must not retry after one.
      params.timeoutMs === undefined ? undefined : { timeout: params.timeoutMs, maxRetries: 0 },
    );

    return {
      content: mapResponseBlocks(response.content),
      stopReason: response.stop_reason as AnthropicStopReason | null,
      usage: mapUsage({ usage: response.usage, cacheTtl: params.cacheTtl }),
      model: response.model,
    };
  } catch (e) {
    throw toAppError(e);
  }
}
