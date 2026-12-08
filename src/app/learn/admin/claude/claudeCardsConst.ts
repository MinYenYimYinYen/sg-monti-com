import type { AnthropicModelId } from "@/app/anthropic/anthropicConst";
import type { CacheTtl } from "@/app/anthropic/AnthropicTypes";

/** Sonnet 5.5, provisionally (plan decision 11): it worked and is affordable. Card quality settles it in pieces 5 and 7. */
export const CLAUDE_CARDS_MODEL: AnthropicModelId = "claude-sonnet-5-5";

/** An hour, because a manager pauses to check cards for longer than 5 minutes (plan decision 6). */
export const CLAUDE_CARDS_CACHE_TTL: CacheTtl = "1h";

/** Stored on every saved session, so conversations from different features can share `claudeSession`. */
export const CLAUDE_CARDS_SESSION_KIND = "studyCards";

export const SHOW_PAGES_TOOL_NAME = "showPages";
export const PROPOSE_CARDS_TOOL_NAME = "proposeStudyCards";
export const READ_SECTION_CARDS_TOOL_NAME = "readSectionCards";

/** A tool whose successful result is only a receipt for Claude, so the chat shows the call and not the result. */
export const QUIET_RESULT_TOOL_NAMES: string[] = [
  SHOW_PAGES_TOOL_NAME,
  PROPOSE_CARDS_TOOL_NAME,
  READ_SECTION_CARDS_TOOL_NAME,
];

/**
 * The most text `readSectionCards` returns (about 6,000 tokens). The result stays in the history and is
 * sent on every later call, so a section of hundreds of cards must not be able to fill the context.
 */
export const READ_SECTION_CARDS_MAX_CHARS = 24_000;

/** Cards in one `proposeStudyCards` call. A chapter's objectives and terms are well under this. */
export const MAX_PROPOSED_CARDS = 100;

/** How wide a proposed picture's box is shown in the Proposals panel. */
export const PICTURE_PREVIEW_WIDTH_PX = 400;

/**
 * The widest the whole page is drawn to show a small box large. Every preview is a canvas the size of the
 * page in memory (about 10 MB at this width), and a list can hold dozens, so a very small box is shown
 * smaller than the target rather than drawn from a huge canvas.
 */
export const PICTURE_PREVIEW_MAX_PAGE_WIDTH_PX = 1400;

/**
 * A list of 40 cards is a long tool call, and thinking tokens count toward the limit too, so the
 * default 8,192 could cut a proposal off. Only what is produced is billed.
 */
export const CLAUDE_CARDS_MAX_TOKENS = 16_384;

/**
 * One model call that reads up to 100 page documents and may write a long answer can take minutes. It
 * must stay under the route's `maxDuration` (a literal 300 in `api/route.ts`, because Next reads it at
 * build time), leaving room to read the pages from the database first. A Vercel plan with a lower
 * function limit needs both lowered together. Setting it also turns off the SDK's retry, so the budget
 * is ours.
 */
export const CLAUDE_CARDS_CALL_TIMEOUT_MS = 240_000;
