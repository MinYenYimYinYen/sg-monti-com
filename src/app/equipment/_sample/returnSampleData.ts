/**
 * TEMPORARY. While true, the five equipment routes read and write an in-memory sample set
 * (`sampleStore.ts`) and never touch the database, so the reports and screens can be judged against
 * realistic history. Deletes are refused. Set to false (or delete `_sample/`, see
 * `src/planning/equipment/90_cleanupPhase.md`) to use real data. One flag for all five routes, so they
 * can never be half real and half sample.
 */
export const returnSampleData: boolean = false;
