// Limits are for storage safety. In practice they leave plenty of headroom for a flash card.

export const CARD_ANSWER_FORMATS = ["text", "points", "steps"] as const;

export const CARD_PROMPT_MAX_CHARS = 300;
export const CARD_NOTE_MAX_CHARS = 600;
export const CARD_ANSWER_TEXT_MAX_CHARS = 1500;
export const CARD_LIST_MAX_ENTRIES = 30;
export const CARD_LIST_ENTRY_MAX_CHARS = 400;
export const CARD_TAG_MAX_COUNT = 6;
export const CARD_TAG_MAX_CHARS = 40;

export const COMPLAINT_ISSUE_MAX_CHARS = 500;
/** Bounds a `saId` in a request. It is not a format check: the id comes from RealGreen. */
export const COMPLAINT_SA_ID_MAX_CHARS = 64;

/**
 * How long the manager's list of open complaints counts as fresh. The tray's badge is only as
 * current as its last load, so this is also how long a new complaint can go unseen without a reload.
 */
export const STUDY_CARD_COMPLAINTS_STALE_MS = 5 * 60 * 1000;

/**
 * How long the loaded card counts count as fresh. They are allowed to go stale while a deck is
 * edited (a decision with the user), so this is also how long a count can be behind.
 */
export const STUDY_CARD_COUNTS_STALE_MS = 15 * 60 * 1000;

/** Bounds the size of one reorder request. It is not a limit on how many cards a section may have. */
export const CARD_REORDER_MAX_KEYS = 1000;
