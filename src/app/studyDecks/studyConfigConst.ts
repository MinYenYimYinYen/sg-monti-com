/**
 * Every tunable learning value lives in this one object. It is hard coded for now, and imports
 * nothing, because it may later become a data module (an admin screen, or a per-user setting). The
 * pure functions that use it take a **section** of it as a parameter and derive their parameter
 * types from `StudyConfig`, so a replacement object can arrive without touching them.
 *
 * Days are the device's local days, as everywhere else in the app (`dateStrings`). The business is
 * in one time zone, so a learner who stays put gets consistent behavior. That holds only while the
 * day-based logic (the goal-date cap, "today's" limits) runs in the browser: a server runs in UTC,
 * and would need a time zone passed in.
 *
 * Not here, because they are not learning settings: `studyCardConst` (storage limits),
 * `REVIEW_OUTCOMES` (data model) and `STUDY_SESSION_STALE_MS`.
 */
export type StudyConfig = {
  scheduling: {
    /** Minutes between tries while a new card is being learned. "Knew" advances a step, and the last step graduates. */
    learningStepsMinutes: readonly number[];
    /** The same, for a card that lapsed. */
    relearningStepsMinutes: readonly number[];
    graduatingIntervalDays: number;
    startingEase: number;
    /** An ease below this makes intervals grow too slowly to be useful. */
    minimumEase: number;
    /** Added to the ease when the learner knew a review card. Anki's "Good" leaves it unchanged, which is 0. */
    easeChangeOnKnew: number;
    /** Taken off the ease when the learner missed a review card. */
    easeLossOnMiss: number;
    /** Share of the old interval kept after a lapse. 0 restarts the card, as Anki does by default. */
    lapseIntervalMultiplier: number;
    minimumIntervalDays: number;
    maximumIntervalDays: number;
    /** With a goal date, no card is due later than this many days before it, so every card comes up once more first. */
    goalBufferDays: number;
  };
  session: {
    /** When nothing else is due, a learning card due within this many minutes is shown early. */
    learnAheadMinutes: number;
    /** Cards "Study more" loads: new ones first, otherwise the ones scheduled soonest. */
    studyMoreBatchSize: number;
    /** The default pace. It rises only when a goal date needs more. */
    newCardsPerDay: number;
    reviewsPerDay: number;
  };
  display: {
    /** Show "Show in 5d" under the answer buttons. Studying a review card early shows them regardless. */
    showIntervalHints: boolean;
  };
};

export const STUDY_CONFIG: StudyConfig = {
  scheduling: {
    learningStepsMinutes: [1, 10],
    relearningStepsMinutes: [10],
    graduatingIntervalDays: 1,
    startingEase: 2.5,
    minimumEase: 1.3,
    easeChangeOnKnew: 0,
    easeLossOnMiss: 0.2,
    lapseIntervalMultiplier: 0,
    minimumIntervalDays: 1,
    maximumIntervalDays: 365,
    goalBufferDays: 2,
  },
  session: {
    learnAheadMinutes: 20,
    studyMoreBatchSize: 10,
    newCardsPerDay: 20,
    reviewsPerDay: 200,
  },
  display: {
    showIntervalHints: false,
  },
};
