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

export const SEARCH_COMMONS_IMAGES_TOOL_NAME = "searchCommonsImages";

/** A tool whose successful result is only a receipt for Claude, so the chat shows the call and not the result. */
export const QUIET_RESULT_TOOL_NAMES: string[] = [
  SHOW_PAGES_TOOL_NAME,
  PROPOSE_CARDS_TOOL_NAME,
  READ_SECTION_CARDS_TOOL_NAME,
  SEARCH_COMMONS_IMAGES_TOOL_NAME,
];

/** Wikimedia Commons results per search, and how much of each description Claude is shown. */
export const COMMONS_MAX_HITS = 6;
export const COMMONS_DESCRIPTION_MAX_CHARS = 300;

/**
 * Photos Claude is shown per search. Each is about 1 to 2 thousand tokens, resent on every later call, so
 * this is fewer than the hits listed.
 */
export const COMMONS_SHOWN_PHOTOS = 4;

/**
 * The thumbnail width asked of Commons, for the photo Claude sees and the one that is stored, so the
 * manager approves what Claude looked at. A thumbnail over `MAX_IMAGE_BYTES` is asked again narrower.
 *
 * Every width must be one of Wikimedia's standard thumbnail sizes (20, 40, 60, 120, 250, 330, 500, 960,
 * 1280, 1920, 3840). Its image servers refuse other sizes with a 429 when they are asked for directly.
 */
export const COMMONS_THUMBNAIL_WIDTHS_PX = [500, 330, 250];

export const COMMONS_STANDARD_THUMBNAIL_WIDTHS_PX = [20, 40, 60, 120, 250, 330, 500, 960, 1280, 1920, 3840];

/** Wikimedia's policy wants a client name and a way to reach whoever runs it, and throttles those without. */
export const COMMONS_USER_AGENT = "SGMontiCardHelper/1.0 (https://sgmonti.com; internal admin tool)";

/** The longest a rate-limited request is made to wait before its one retry. */
export const COMMONS_RETRY_MAX_WAIT_MS = 4_000;

/** How wide a Commons photo is shown in the Proposals panel. A standard Wikimedia width, or its servers refuse the browser too. */
export const COMMONS_PREVIEW_WIDTH_PX = 330;

/** The longest a Commons request may take before it is given up on. */
export const COMMONS_TIMEOUT_MS = 8_000;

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
 * A picture cut from a PDF page is drawn this wide, then shrunk to fit the store's size limit, so the
 * shrinking starts from more detail than it keeps.
 */
export const PICTURE_CAPTURE_WIDTH_PX = 1200;

/** The longest side the capture canvas may have, so a tall narrow box cannot ask for a huge canvas. */
export const PICTURE_CAPTURE_MAX_SIDE_PX = 2400;

/**
 * A chapter can yield 40 or more cards in one tool call, and thinking tokens count toward the limit
 * too, so a smaller limit cut proposals off. This is `MAX_SERVER_TOKENS_CAP`, the most a server call
 * may ask for. Only what is produced is billed.
 */
export const CLAUDE_CARDS_MAX_TOKENS = 24_000;

/**
 * Picking cards from pages is mostly extraction, so a long think only spends the token limit and the
 * call's time. Set by the route, because the browser schema drops it. Raise to "medium" if the choice
 * of cards gets thin.
 */
export const CLAUDE_CARDS_EFFORT = "low";

/**
 * One model call that reads up to 100 page documents and may write a long answer can take minutes. It
 * must stay under the route's `maxDuration` (a literal 300 in `api/route.ts`, because Next reads it at
 * build time), leaving room to read the pages from the database first. A Vercel plan with a lower
 * function limit needs both lowered together. Setting it also turns off the SDK's retry, so the budget
 * is ours.
 */
export const CLAUDE_CARDS_CALL_TIMEOUT_MS = 240_000;
