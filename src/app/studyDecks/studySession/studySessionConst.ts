/** How long the student's list of assigned decks counts as fresh. */
export const STUDY_SESSION_STALE_MS = 5 * 60 * 1000;

/** The longest a browser timer can wait (a 32-bit count of milliseconds). A longer one fires at once. */
export const MAX_TIMER_DELAY_MS = 2_147_483_647;

/** Added to the wake-up timer so it never fires a moment before the card is actually available. */
export const WAKE_UP_MARGIN_MS = 1000;
