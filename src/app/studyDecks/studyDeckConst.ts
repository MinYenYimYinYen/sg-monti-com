export const STUDY_DECK_STATUSES = ["draft", "published"] as const;

export const STUDY_DECK_TITLE_MAX_LENGTH = 120;
export const STUDY_DECK_DESCRIPTION_MAX_LENGTH = 2000;

/** How long a loaded list of decks counts as fresh. */
export const STUDY_DECK_LIST_STALE_MS = 15 * 60 * 1000;
