/** How far back "answers recently" looks. A rolling window, so no time zone can move a boundary. */
export const STUDY_PROGRESS_RECENT_DAYS = 7;

/**
 * How long a loaded report counts as fresh. Short, because a manager opens this to see what has
 * happened since they last looked. The screen also has a refresh button.
 */
export const STUDY_PROGRESS_STALE_MS = 60 * 1000;

export const MS_PER_DAY = 24 * 60 * 60 * 1000;
