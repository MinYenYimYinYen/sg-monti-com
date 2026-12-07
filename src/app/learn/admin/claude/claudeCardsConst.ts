import type { AnthropicModelId } from "@/app/anthropic/anthropicConst";
import type { CacheTtl } from "@/app/anthropic/AnthropicTypes";

/** The measurement page starts on Sonnet, the likely choice (plan decision 11), and can switch to compare. */
export const MEASURE_DEFAULT_MODEL: AnthropicModelId = "claude-sonnet-5-5";

/** An hour, because a manager pauses to check cards for longer than 5 minutes (plan decision 6). */
export const MEASURE_DEFAULT_CACHE_TTL: CacheTtl = "1h";

/**
 * One model call that reads up to 100 page documents and may write a long answer can take minutes. It
 * must stay under the route's `maxDuration` (a literal 300 in `api/route.ts`, because Next reads it at
 * build time), leaving room to read the pages from the database first. A Vercel plan with a lower
 * function limit needs both lowered together. Setting it also turns off the SDK's retry, so the budget
 * is ours.
 */
export const CLAUDE_CARDS_CALL_TIMEOUT_MS = 240_000;

/**
 * For the measurement page only: a neutral instruction, so a measured prompt is not shaped by card
 * writing rules that belong to piece 5. It asks for page numbers so the titles on the page documents
 * can be seen to work. Fixed text keeps the cached prefix identical from call to call.
 */
export const MEASURE_SYSTEM_PROMPT =
  "You are helping a manager study a PDF. Each page of it is attached as its own document, titled with " +
  "its real PDF page number. Answer from the pages, and name the PDF page number of anything you rely on.";
