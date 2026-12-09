/**
 * Models the route will accept. Fable is left out on purpose: it costs 80x Haiku per input token,
 * and this is a generic chat for trying things, not a place to spend that by accident. Add it here
 * and in `anthropicPricing.ts` together if it is ever wanted.
 */
export const ALLOWED_MODELS = ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"] as const;
export type AnthropicModelId = (typeof ALLOWED_MODELS)[number];

export const DEFAULT_MODEL: AnthropicModelId = "claude-haiku-5-5";

export const MODEL_OPTIONS: readonly { modelId: AnthropicModelId; label: string }[] = [
  { modelId: "claude-haiku-5-5", label: "Haiku 5.5 (cheapest)" },
  { modelId: "claude-sonnet-5-5", label: "Sonnet 5.5" },
  { modelId: "claude-opus-5-5", label: "Opus 5.5" },
];

/**
 * Thinking is on by default and its tokens count toward `max_tokens`, so a small limit can be spent
 * before any answer text appears. Hence the generous default.
 */
export const DEFAULT_MAX_TOKENS = 8192 // originally 2048;
export const MAX_TOKENS_CAP = 32768  // originall 8192;

/**
 * What a feature that builds its own request on the server may ask for, such as one that turns a PDF
 * into many cards. Only server code can pass it, because the browser schema stops at `MAX_TOKENS_CAP`.
 * The SDK refuses a non-streaming call it estimates at over 10 minutes (above about 21,000 tokens)
 * only when the call has no timeout of its own. Every caller that asks for more than the browser
 * cap must therefore pass `timeoutMs`, as the study import does. Real limits are time, not tokens:
 * a long answer from a large model can outlast the route's `maxDuration` first.
 */
export const MAX_SERVER_TOKENS_CAP = 24_000;

export const MAX_MESSAGES = 100;
export const MAX_TOOLS = 20;
export const MAX_SYSTEM_CHARS = 8_000;
export const MAX_TOOL_DESCRIPTION_CHARS = 2_000;
export const TOOL_NAME_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

/**
 * Size of the whole request body (messages, system prompt and tool schemas) as JSON. About 4
 * characters per token puts this near 50k tokens, well under the 100k-token step where Haiku's
 * price jumps 5x. It is a rough guard against a runaway conversation, not an exact token count.
 */
export const MAX_REQUEST_CHARS = 200_000;

/**
 * A backstop for a document the server builds itself. Decoded PDF bytes, not base64. A feature that
 * receives the file through a Vercel route is held to a smaller size by the platform's body limit.
 * The page count (100 a request) is not checked here: Anthropic rejects a PDF over it.
 */
export const MAX_DOCUMENT_BYTES = 10_000_000;

/**
 * A chapter is sent as one document per stored page (20 to 40), so a request may carry many. Ours to
 * raise: Anthropic's own limit is 600 pages when the context window is 1M tokens, and 100 under it.
 */
export const MAX_DOCUMENTS_PER_REQUEST = 100;

/**
 * Raw bytes of every document in one request together. Anthropic caps the whole request at 128 MB,
 * and base64 adds a third, so this stays well under it while leaving the function room in memory.
 * Ours to raise. Outgoing requests to Anthropic are not held to Vercel's 4.5 MB incoming-body limit.
 */
export const MAX_TOTAL_DOCUMENT_BYTES = 60_000_000;

/**
 * Explicit cache breakpoints placed on page documents. A request may have 4 in all, and the
 * top-level one that `cacheTtl` adds uses a slot, so 3 are left. Only the previous request's
 * positions matter for the lookback, which is why the most recent references are the ones marked.
 */
export const MAX_DOCUMENT_CACHE_BREAKPOINTS = 3;

/**
 * Pictures one request may carry. They stay in the history and are resent on every call, at roughly 1 to 2
 * thousand tokens each, so this bounds what a long search conversation can cost. Ours to raise.
 */
export const MAX_IMAGES_PER_REQUEST = 12;

/** Decoded bytes of one picture. The same limit as a stored image, so what Claude saw can be stored. */
export const MAX_IMAGE_BYTES = 500_000;

/** How many model calls one prompt may take when tools are involved. */
export const MAX_TOOL_ITERATIONS = 6;
export const MAX_TOOL_RESULT_CHARS = 20_000;

/**
 * One request can take a while on a larger model, and the SDK retries once on a rate limit or
 * overload. Worst case is about two attempts of the timeout, which must stay under the route's
 * `maxDuration` (a literal in `api/route.ts`, because Next reads it at build time).
 */
export const ANTHROPIC_TIMEOUT_MS = 50_000;
export const ANTHROPIC_MAX_RETRIES = 1;
